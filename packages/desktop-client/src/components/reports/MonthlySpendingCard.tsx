import { useEffect, useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import type { CalendarWidget } from '@actual-app/core/types/models';

import { BigAmount } from '#components/BigAmount';
import { SECTION_LABEL_STYLE } from '#components/mobile/budget/ExpenseGroupListItem';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useCategories } from '#hooks/useCategories';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { aqlQuery } from '#queries/aqlQuery';
import { spendingQuery } from '#util/monthlyReport';

import { rangeBefore } from './customRange';
import type { DateRange } from './customRange';
import { CustomRangeFields } from './CustomRangeFields';
import { SpendingCalendar } from './SpendingCalendar';

const BAR_AREA_HEIGHT = 90;
const TOP_CATEGORIES = 5;

export type SpendingPeriod = 'month' | 'quarter' | 'year' | 'custom';

type MonthTotal = { month: string; spent: number };

/** Spending for each month between two months or days, oldest first. */
function useMonthlySpending(start: string, end: string) {
  const [totals, setTotals] = useState<MonthTotal[] | null>(null);

  useEffect(() => {
    let isCurrent = true;
    const months = monthUtils.rangeInclusive(
      monthUtils.getMonth(start),
      monthUtils.getMonth(end),
    );

    void aqlQuery(
      spendingQuery(start, end)
        .groupBy([{ $month: '$date' }])
        .select([
          { month: { $month: '$date' } },
          { amount: { $sum: '$amount' } },
        ]),
    ).then(({ data }: { data: Array<{ month: string; amount: number }> }) => {
      if (!isCurrent) return;
      const byMonth = new Map(data.map(row => [row.month, -row.amount]));
      setTotals(
        months.map(month => ({ month, spent: byMonth.get(month) ?? 0 })),
      );
    });

    return () => {
      isCurrent = false;
    };
  }, [start, end]);

  return totals;
}

/** Spending by category between two months or days, largest first. */
function useCategorySpending(start: string, end: string) {
  const [rows, setRows] = useState<Array<{
    category: string | null;
    spent: number;
  }> | null>(null);

  useEffect(() => {
    let isCurrent = true;
    void aqlQuery(
      spendingQuery(start, end)
        .groupBy(['category'])
        .select(['category', { amount: { $sum: '$amount' } }]),
    ).then(
      ({
        data,
      }: {
        data: Array<{ category: string | null; amount: number }>;
      }) => {
        if (!isCurrent) return;
        setRows(
          data
            .map(row => ({ category: row.category, spent: -row.amount }))
            .sort((a, b) => b.spent - a.spent),
        );
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [start, end]);

  return rows;
}

function periodMonths(period: SpendingPeriod, end: string) {
  switch (period) {
    case 'quarter':
      return 3;
    case 'year':
      return Number(end.slice(5, 7));
    default:
      return 1;
  }
}

type MonthlySpendingCardProps = {
  /** The month picked at the top; every period but "Custom" ends with it. */
  month: string;
  period: SpendingPeriod;
  /** The dates picked under "Custom". */
  range: DateRange;
  calendar?: CalendarWidget;
  onChangePeriod: (period: SpendingPeriod) => void;
  onChangeRange: (range: DateRange) => void;
};

/**
 * The top of the phone Reports page: a period switch, what was spent in that
 * period with a bar for each month, and the categories it went to.
 */
export function MonthlySpendingCard({
  month,
  period,
  range,
  calendar,
  onChangePeriod,
  onChangeRange,
}: MonthlySpendingCardProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const isCustom = period === 'custom';
  const count = periodMonths(period, month);
  const start = isCustom ? range.start : monthUtils.subMonths(month, count - 1);
  const end = isCustom ? range.end : month;
  const totals = useMonthlySpending(
    isCustom ? start : monthUtils.subMonths(month, 23),
    end,
  );
  const before = rangeBefore(range);
  const customBefore = useMonthlySpending(before.start, before.end);

  const options: Array<[SpendingPeriod, string]> = [
    ['month', t('Month')],
    ['quarter', t('3 months')],
    ['year', t('Year')],
    ['custom', t('Custom')],
  ];

  return (
    <View style={{ gap: 12, marginBottom: 12 }}>
      <View className="fx-segmented" role="group" aria-label={t('Period')}>
        {options.map(([value, label]) => (
          <Button
            key={value}
            variant="bare"
            aria-pressed={period === value}
            onPress={() => onChangePeriod(value)}
          >
            {label}
          </Button>
        ))}
      </View>
      {isCustom && <CustomRangeFields range={range} onChange={onChangeRange} />}
      {totals && totals.length > 0 && (
        <SpendingSummary
          totals={totals}
          count={isCustom ? totals.length : count}
          customBefore={customBefore ?? []}
          period={period}
          range={range}
          locale={locale}
        />
      )}
      <TopCategories start={start} end={end} />
      {calendar && (
        <SpendingCalendar widget={calendar} start={start} end={end} />
      )}
    </View>
  );
}

function SpendingSummary({
  totals,
  count,
  customBefore,
  period,
  range,
  locale,
}: {
  totals: MonthTotal[];
  count: number;
  /** Spending in the same number of days before the custom dates. */
  customBefore: MonthTotal[];
  period: SpendingPeriod;
  range: DateRange;
  locale: ReturnType<typeof useLocale>;
}) {
  const { t } = useTranslation();
  const monthName = (month: string, pattern: string) =>
    monthUtils.format(month, pattern, locale);

  const sum = (list: MonthTotal[]) =>
    list.reduce((total, month) => total + month.spent, 0);
  const inPeriod = totals.slice(-count);
  // The same stretch just before: the previous month or three months, or
  // the same months last year.
  const before =
    period === 'custom'
      ? customBefore
      : period === 'year'
        ? totals.slice(-12 - count, -12)
        : totals.slice(-2 * count, -count);
  const spent = sum(inPeriod);
  const previous = sum(before);
  const change =
    previous > 0 ? Math.round(((spent - previous) / previous) * 100) : null;

  const current = totals[totals.length - 1].month;
  const title =
    period === 'quarter'
      ? t('Spent from {{start}} to {{end}}', {
          start: monthName(inPeriod[0].month, 'MMMM'),
          end: monthName(current, 'MMMM'),
        })
      : period === 'year'
        ? t('Spent in {{year}}', { year: current.slice(0, 4) })
        : period === 'custom'
          ? t('Spent from {{start}} to {{end}}', {
              start: monthName(range.start, 'd MMM yyyy'),
              end: monthName(range.end, 'd MMM yyyy'),
            })
          : t('Spent in {{month}}', { month: monthName(current, 'MMMM') });
  const compareTo =
    period === 'quarter'
      ? t('the 3 months before')
      : period === 'year'
        ? t('this time last year')
        : period === 'custom'
          ? t('the same number of days before')
          : monthName(totals[totals.length - 2]?.month ?? current, 'MMMM');

  const bars =
    period === 'custom'
      ? totals
      : totals.slice(period === 'year' ? -Math.max(count, 6) : -6);
  const highest = Math.max(1, ...bars.map(bar => bar.spent));
  const firstInPeriod = inPeriod[0].month;

  return (
    <View className="fx-card" style={{ padding: 18, gap: 6 }}>
      <Text
        style={{ fontSize: 14, fontWeight: 500, color: theme.pageTextLight }}
      >
        {title}
      </Text>
      <BigAmount value={spent} size={36} color={theme.pageText} />
      {change != null && (
        <Text
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: change <= 0 ? theme.numberPositive : theme.numberNegative,
          }}
        >
          {change <= 0
            ? t('↘ {{percent}}% less than {{when}}', {
                percent: Math.abs(change),
                when: compareTo,
              })
            : t('↗ {{percent}}% more than {{when}}', {
                percent: change,
                when: compareTo,
              })}
        </Text>
      )}
      <View
        role="img"
        aria-label={t('Spending for each month')}
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: 4,
          height: BAR_AREA_HEIGHT + 24,
          marginTop: 12,
        }}
      >
        {bars.map(({ month, spent: monthSpent }) => {
          const isIn = month >= firstInPeriod;
          return (
            <View key={month} style={{ flex: 1, alignItems: 'center', gap: 8 }}>
              <View
                style={{
                  width: '100%',
                  maxWidth: 30,
                  height: Math.max(6, (monthSpent / highest) * BAR_AREA_HEIGHT),
                  borderRadius: 8,
                  backgroundColor: isIn ? theme.accent : theme.tableBorder,
                  transition: 'height 0.5s ease',
                }}
              />
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: isIn ? 600 : 500,
                  color: isIn ? theme.pageText : theme.pageTextSubdued,
                }}
              >
                {monthName(month, 'MMM')}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function TopCategories({ start, end }: { start: string; end: string }) {
  const { t } = useTranslation();
  const format = useFormat();
  const rows = useCategorySpending(start, end);
  const { data: { list: categories = [] } = {} } = useCategories();
  const names = useMemo(
    () => new Map(categories.map(category => [category.id, category.name])),
    [categories],
  );

  if (!rows || rows.length === 0) return null;
  const total = rows.reduce((sum, row) => sum + row.spent, 0);
  const top = rows.slice(0, TOP_CATEGORIES);

  return (
    <View>
      <View style={{ ...SECTION_LABEL_STYLE, paddingTop: 6 }}>
        <Text>
          <Trans>Top categories</Trans>
        </Text>
        <Text style={{ textTransform: 'none', letterSpacing: 0 }}>
          <Trans>Share</Trans>
        </Text>
      </View>
      <View className="fx-list">
        {top.map(row => {
          const share = total > 0 ? Math.round((row.spent / total) * 100) : 0;
          const name =
            (row.category && names.get(row.category)) || t('Uncategorized');
          return (
            <View
              key={row.category ?? 'none'}
              className="fx-list-row"
              style={{ padding: '12px 14px', gap: 8 }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <Text style={{ fontSize: 15, fontWeight: 500 }}>{name}</Text>
                <PrivacyFilter>
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: 500,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {format(row.spent, 'financial-no-decimals')}
                    <Text style={{ color: theme.pageTextSubdued }}>
                      {' · '}
                      {share}%
                    </Text>
                  </Text>
                </PrivacyFilter>
              </View>
              <View
                role="progressbar"
                aria-valuenow={share}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={t('Share of spending on {{name}}', { name })}
                className="fx-track fx-track-thin"
              >
                <div style={{ width: `${share}%` }} />
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}
