import React from 'react';
import type { JSX } from 'react';

import { AlignedText } from '@actual-app/components/aligned-text';
import { send } from '@actual-app/core/platform/client/connection';
import * as monthUtils from '@actual-app/core/shared/months';
import { q } from '@actual-app/core/shared/query';
import type { RuleConditionEntity } from '@actual-app/core/types/models';
import type { Locale } from 'date-fns';
import * as d from 'date-fns';
import { t } from 'i18next';

import { FinancialText } from '#components/FinancialText';
import {
  intervalDateFormats,
  intervalKey,
  intervalKeys,
  isDayLevel,
} from '#components/reports/reportInterval';
import type { ReportInterval } from '#components/reports/reportInterval';
import { excludeCardPaymentsFilter } from '#components/reports/spreadsheets/card-payments';
import { indexCashFlow, runAll } from '#components/reports/util';
import type { FormatType } from '#hooks/useFormat';
import type { useSpreadsheet } from '#hooks/useSpreadsheet';

export function simpleCashFlow(
  startMonth: string,
  endMonth: string,
  conditions: RuleConditionEntity[] = [],
  conditionsOp: 'and' | 'or' = 'and',
) {
  // Exact days (such as this week) are kept; months cover the whole month.
  const start = monthUtils.isValidYearMonthDay(startMonth)
    ? startMonth
    : monthUtils.firstDayOfMonth(startMonth);
  const end = monthUtils.isValidYearMonthDay(endMonth)
    ? endMonth
    : monthUtils.lastDayOfMonth(endMonth);

  return async (
    spreadsheet: ReturnType<typeof useSpreadsheet>,
    setData: (data: { graphData: { income: number; expense: number } }) => void,
  ) => {
    const { filters } = await send('make-filters-from-conditions', {
      conditions: conditions.filter(cond => !cond.customName),
    });
    const conditionsOpKey = conditionsOp === 'or' ? '$or' : '$and';

    const cardFilter = await excludeCardPaymentsFilter();
    function makeQuery() {
      return q('transactions')
        .filter({
          [conditionsOpKey]: filters,
        })
        .filter({
          $and: [
            { date: { $gte: start } },
            {
              date: {
                $lte:
                  end > monthUtils.currentDay() ? monthUtils.currentDay() : end,
              },
            },
          ],
          'account.offbudget': false,
          'payee.transfer_acct': null,
          // Opening balances are not income or spending.
          starting_balance_flag: false,
        })
        .filter(cardFilter)
        .calculate({ $sum: '$amount' });
    }

    return runAll(
      [
        makeQuery().filter({ amount: { $gt: 0 } }),
        makeQuery().filter({ amount: { $lt: 0 } }),
      ],
      data => {
        setData({
          graphData: {
            income: data[0],
            expense: data[1],
          },
        });
      },
    );
  };
}

export function cashFlowByDate(
  startMonth: string,
  endMonth: string,
  interval: ReportInterval,
  conditions: RuleConditionEntity[] = [],
  conditionsOp: 'and' | 'or',
  locale: Locale,
  format: (value: unknown, type?: FormatType) => string,
  firstDayOfWeekIdx: string = '0',
) {
  const start = monthUtils.firstDayOfMonth(startMonth);
  const end = monthUtils.lastDayOfMonth(endMonth);
  const fixedEnd =
    end > monthUtils.currentDay() ? monthUtils.currentDay() : end;

  return async (
    spreadsheet: ReturnType<typeof useSpreadsheet>,
    setData: (data: ReturnType<typeof recalculate>) => void,
  ) => {
    const { filters } = await send('make-filters-from-conditions', {
      conditions: conditions.filter(cond => !cond.customName),
    });
    const conditionsOpKey = conditionsOp === 'or' ? '$or' : '$and';

    function makeQuery() {
      const query = q('transactions')
        .filter({
          [conditionsOpKey]: filters,
        })
        .filter({
          $and: [
            { date: { $transform: '$month', $gte: start } },
            { date: { $transform: '$month', $lte: fixedEnd } },
          ],
          'account.offbudget': false,
        });

      // Weeks are summed from days, quarters and years from months.
      if (!isDayLevel(interval)) {
        return query
          .groupBy([{ $month: '$date' }, 'payee.transfer_acct'])
          .select([
            { date: { $month: '$date' } },
            { isTransfer: 'payee.transfer_acct' },
            { amount: { $sum: '$amount' } },
          ]);
      }

      return query
        .groupBy(['date', 'payee.transfer_acct'])
        .select([
          'date',
          { isTransfer: 'payee.transfer_acct' },
          { amount: { $sum: '$amount' } },
        ]);
    }

    return runAll(
      [
        q('transactions')
          .filter({
            [conditionsOpKey]: filters,
            date: { $transform: '$month', $lt: start },
            'account.offbudget': false,
          })
          .calculate({ $sum: '$amount' }),
        makeQuery().filter({ amount: { $gt: 0 } }),
        makeQuery().filter({ amount: { $lt: 0 } }),
      ],
      data => {
        setData(
          recalculate(
            data,
            start,
            fixedEnd,
            interval,
            locale,
            format,
            firstDayOfWeekIdx,
          ),
        );
      },
    );
  };
}

function recalculate(
  data: [
    number,
    Array<{ date: string; isTransfer: string | null; amount: number }>,
    Array<{ date: string; isTransfer: string | null; amount: number }>,
  ],
  start: string,
  end: string,
  interval: ReportInterval,
  locale: Locale,
  format: (value: unknown, type?: FormatType) => string,
  firstDayOfWeekIdx: string,
) {
  const [startingBalance, income, expense] = data;
  const toBucket = (trans: (typeof income)[number]) => ({
    ...trans,
    date: intervalKey(trans.date, interval, firstDayOfWeekIdx),
    isTransfer: trans.isTransfer !== null,
  });
  const convIncome = income.map(toBucket);
  const convExpense = expense.map(toBucket);
  const dates = intervalKeys(start, end, interval, firstDayOfWeekIdx);
  const titleFormat = intervalDateFormats(interval).title;
  const incomes = indexCashFlow(convIncome);
  const expenses = indexCashFlow(convExpense);

  let balance = startingBalance;
  let totalExpenses = 0;
  let totalIncome = 0;
  let totalTransfers = 0;

  const graphData = dates.reduce<{
    expenses: Array<{ x: Date; y: number }>;
    income: Array<{ x: Date; y: number }>;
    transfers: Array<{ x: Date; y: number }>;
    balances: Array<{
      x: Date;
      y: number;
      premadeLabel: JSX.Element;
      amount: number;
    }>;
  }>(
    (res, date) => {
      let income = 0;
      let expense = 0;
      let creditTransfers = 0;
      let debitTransfers = 0;

      if (incomes[date]) {
        income = !incomes[date].false ? 0 : incomes[date].false;
        creditTransfers = !incomes[date].true ? 0 : incomes[date].true;
      }
      if (expenses[date]) {
        expense = !expenses[date].false ? 0 : expenses[date].false;
        debitTransfers = !expenses[date].true ? 0 : expenses[date].true;
      }

      totalExpenses += expense;
      totalIncome += income;
      balance += income + expense + creditTransfers + debitTransfers;
      totalTransfers += creditTransfers + debitTransfers;
      const x = d.parseISO(date);

      const label = (
        <div>
          <div style={{ marginBottom: 10 }}>
            <strong>{d.format(x, titleFormat, { locale })}</strong>
          </div>
          <div style={{ lineHeight: 1.5 }}>
            <AlignedText
              left={t('Income:')}
              right={
                <FinancialText>{format(income, 'financial')}</FinancialText>
              }
            />
            <AlignedText
              left={t('Expenses:')}
              right={
                <FinancialText>{format(expense, 'financial')}</FinancialText>
              }
            />
            <AlignedText
              left={t('Change:')}
              right={
                <FinancialText as="strong">
                  {format(income + expense, 'financial')}
                </FinancialText>
              }
            />
            {creditTransfers + debitTransfers !== 0 && (
              <AlignedText
                left={t('Transfers:')}
                right={
                  <FinancialText>
                    {format(creditTransfers + debitTransfers, 'financial')}
                  </FinancialText>
                }
              />
            )}
            <AlignedText
              left={t('Balance:')}
              right={
                <FinancialText>{format(balance, 'financial')}</FinancialText>
              }
            />
          </div>
        </div>
      );

      res.income.push({ x, y: income });
      res.expenses.push({ x, y: expense });
      res.transfers.push({
        x,
        y: creditTransfers + debitTransfers,
      });
      res.balances.push({
        x,
        y: balance,
        premadeLabel: label,
        amount: balance,
      });
      return res;
    },
    { expenses: [], income: [], transfers: [], balances: [] },
  );

  const { balances } = graphData;

  return {
    graphData,
    balance: balances[balances.length - 1].amount,
    totalExpenses,
    totalIncome,
    totalTransfers,
    totalChange: balances[balances.length - 1].amount - balances[0].amount,
  };
}
