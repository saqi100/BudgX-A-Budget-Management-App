/* oxlint-disable actual/no-color-literals -- the page is opened outside the
   app and in mail apps, where the theme's colours don't exist. */
import { send } from '@actual-app/core/platform/client/connection';
import { getCurrency } from '@actual-app/core/shared/currencies';
import * as monthUtils from '@actual-app/core/shared/months';
import { q } from '@actual-app/core/shared/query';
import {
  getNumberFormat,
  integerToCurrency,
  parseNumberFormat,
} from '@actual-app/core/shared/util';
import type { SyncedPrefs } from '@actual-app/core/types/prefs';
import { t } from 'i18next';

import { aqlQuery } from '#queries/aqlQuery';

const BIGGEST = 10;
const TREND_MONTHS = 6;

const firstDay = (date: string) =>
  date.length === 7 ? monthUtils.firstDayOfMonth(date) : date;
const lastDay = (date: string) =>
  date.length === 7 ? monthUtils.lastDayOfMonth(date) : date;

/** Outflows on budget accounts between two months or days, leaving out
 * transfers and opening balances. */
export function spendingQuery(start: string, end: string) {
  return q('transactions').filter({
    $and: [
      { date: { $gte: firstDay(start) } },
      { date: { $lte: lastDay(end) } },
    ],
    'account.offbudget': false,
    'payee.transfer_acct': null,
    starting_balance_flag: false,
    amount: { $lt: 0 },
  });
}

type BudgetLine = {
  name: string;
  budgeted: number;
  spent: number;
  balance: number;
};

export type MonthlyReport = {
  month: string;
  madeAt: Date;
  /** Spending for each month up to this one, oldest first. */
  trend: Array<{ month: string; spent: number }>;
  income: number;
  categories: Array<{ name: string; spent: number }>;
  groups: Array<BudgetLine & { categories: BudgetLine[] }>;
  /** Spending by day of the month. */
  days: Map<number, number>;
  biggest: Array<{
    date: string;
    payee: string;
    category: string;
    amount: number;
  }>;
  prefs: SyncedPrefs;
};

async function rows<T>(query: ReturnType<typeof q>): Promise<T[]> {
  const { data } = await aqlQuery(query);
  return data;
}

/** The month's budget, or null for a month the budget doesn't cover. */
async function loadBudget(month: string) {
  const bounds = await send('get-budget-bounds');
  if (month < bounds.start || month > bounds.end) return null;
  return send('api/budget-month', { month });
}

export async function loadMonthlyReport(month: string): Promise<MonthlyReport> {
  const first = monthUtils.subMonths(month, TREND_MONTHS - 1);
  const [trend, byCategory, byDay, biggest, budget, prefs] = await Promise.all([
    rows<{ month: string; amount: number }>(
      spendingQuery(first, month)
        .groupBy([{ $month: '$date' }])
        .select([
          { month: { $month: '$date' } },
          { amount: { $sum: '$amount' } },
        ]),
    ),
    rows<{ name: string | null; amount: number }>(
      spendingQuery(month, month)
        .groupBy(['category'])
        .select([{ name: 'category.name' }, { amount: { $sum: '$amount' } }]),
    ),
    rows<{ date: string; amount: number }>(
      spendingQuery(month, month)
        .groupBy(['date'])
        .select(['date', { amount: { $sum: '$amount' } }]),
    ),
    rows<{
      date: string;
      amount: number;
      payee: string | null;
      category: string | null;
    }>(
      spendingQuery(month, month)
        .select([
          'date',
          'amount',
          { payee: 'payee.name' },
          { category: 'category.name' },
        ])
        .orderBy({ amount: 'asc' })
        .limit(BIGGEST),
    ),
    loadBudget(month),
    send('preferences/get'),
  ]);

  const spentIn = new Map(trend.map(row => [row.month, -row.amount]));
  const isUsed = (line: BudgetLine) =>
    line.budgeted !== 0 || line.spent !== 0 || line.balance !== 0;
  const toLine = (item: object): BudgetLine => {
    const line = item as Record<string, unknown>;
    return {
      name: String(line.name),
      budgeted: Number(line.budgeted) || 0,
      spent: -(Number(line.spent) || 0),
      balance: Number(line.balance) || 0,
    };
  };

  return {
    month,
    madeAt: new Date(),
    trend: monthUtils
      .rangeInclusive(first, month)
      .map(m => ({ month: m, spent: spentIn.get(m) ?? 0 })),
    income: budget?.totalIncome ?? 0,
    categories: byCategory
      .map(row => ({
        name: row.name ?? t('Uncategorized'),
        spent: -row.amount,
      }))
      .sort((a, b) => b.spent - a.spent),
    groups: (budget?.categoryGroups ?? [])
      .filter(group => !group.is_income && !group.hidden)
      .map(group => ({
        ...toLine(group),
        categories: (group.categories ?? []).map(toLine).filter(isUsed),
      }))
      .filter(group => group.categories.length > 0),
    days: new Map(
      byDay.map(row => [Number(row.date.slice(8, 10)), -row.amount]),
    ),
    biggest: biggest.map(row => ({
      date: row.date,
      payee: row.payee ?? '',
      category: row.category ?? t('Uncategorized'),
      amount: -row.amount,
    })),
    prefs,
  };
}

/** Names come from bank statements, so nothing goes in the page unescaped. */
function esc(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function makeMoney(prefs: SyncedPrefs) {
  const currency = getCurrency(prefs.defaultCurrencyCode || '');
  const { formatter } = getNumberFormat({
    format: parseNumberFormat({
      format: prefs.numberFormat,
      hideFraction: true,
    }).format,
    decimalPlaces: 0,
  });
  const space =
    prefs.currencySpaceBetweenAmountAndSymbol === 'true' ? '\u202F' : '';
  return (value: number) => {
    const amount = integerToCurrency(Math.abs(value), formatter);
    // A few paise round to nothing: no "-0".
    const sign = value < 0 && /[1-9]/.test(amount) ? '-' : '';
    if (!currency.symbol) return sign + amount;
    return prefs.currencySymbolPosition === 'after'
      ? `${sign}${amount}${space}${esc(currency.symbol)}`
      : `${sign}${esc(currency.symbol)}${space}${amount}`;
  };
}

const INK = '#17231d';
const MUTED = '#5c6b63';
const LINE = '#e3e9e5';
const GREEN = '#0f7a4f';
const GREEN_SOFT = '#cfe8db';
const RED = '#b42318';
const cell = `padding:9px 0;border-bottom:1px solid ${LINE};font-size:14px;`;
const number = 'text-align:right;white-space:nowrap;';

// Mail apps drop <style> sheets, flexbox and SVG: tables and inline styles.
const table = (body: string, style = '') =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;${style}">${body}</table>`;

const section = (title: string, body: string) =>
  `<h2 style="margin:28px 0 8px;font-size:17px;color:${INK};">${esc(title)}</h2>${body}`;

function bar(share: number, color = GREEN) {
  const width = Math.max(1, Math.min(100, Math.round(share)));
  return table(
    `<tr><td style="width:${width}%;height:8px;background:${color};border-radius:4px;font-size:0;">&nbsp;</td><td style="font-size:0;">&nbsp;</td></tr>`,
    'margin-top:6px;table-layout:fixed;',
  );
}

/** A complete page that needs nothing else: it opens anywhere, also offline. */
export function renderMonthlyReport(report: MonthlyReport) {
  const { month, trend, income, categories, groups, days, biggest } = report;
  const money = makeMoney(report.prefs);
  const name = monthUtils.format(month, 'MMMM yyyy');
  const spent = trend[trend.length - 1].spent;
  const before = trend[trend.length - 2];
  const change =
    before.spent > 0
      ? Math.round(((spent - before.spent) / before.spent) * 100)
      : null;
  const left = income - spent;

  const stat = (label: string, value: number, color = INK) =>
    `<td style="padding:12px 6px;text-align:center;"><div style="font-size:12px;color:${MUTED};">${esc(label)}</div><div style="margin-top:3px;font-size:18px;font-weight:700;color:${color};white-space:nowrap;">${money(value)}</div></td>`;

  const highest = Math.max(1, ...trend.map(item => item.spent));
  const trendRows = trend
    .map(
      item =>
        `<tr><td style="${cell}width:44px;color:${MUTED};">${esc(monthUtils.format(item.month, 'MMM'))}</td><td style="${cell}">${bar((item.spent / highest) * 100, item.month === month ? GREEN : GREEN_SOFT)}</td><td style="${cell}${number}width:104px;">${money(item.spent)}</td></tr>`,
    )
    .join('');

  const categoryRows = categories
    .map(item => {
      const share = spent > 0 ? (item.spent / spent) * 100 : 0;
      return `<tr><td style="${cell}">${esc(item.name)}${bar(share)}</td><td style="${cell}${number}padding-left:14px;width:120px;">${money(item.spent)} <span style="color:${MUTED};">${Math.round(share)}%</span></td></tr>`;
    })
    .join('');

  const budgetRow = (line: BudgetLine, isGroup: boolean) => {
    const weight = isGroup ? 'font-weight:700;background:#f3f7f4;' : '';
    return `<tr><td style="${cell}${weight}padding-left:${isGroup ? 6 : 14}px;">${esc(line.name)}</td><td style="${cell}${weight}${number}">${money(line.budgeted)}</td><td style="${cell}${weight}${number}padding-left:8px;">${money(line.spent)}</td><td style="${cell}${weight}${number}padding:9px 6px 9px 8px;color:${line.balance < 0 ? RED : INK};">${money(line.balance)}</td></tr>`;
  };
  const head = (labels: string[]) =>
    `<tr>${labels.map((label, i) => `<th style="${cell}font-size:12px;font-weight:600;color:${MUTED};text-align:${i === 0 ? 'left' : 'right'};">${esc(label)}</th>`).join('')}</tr>`;

  const weekStart = Number(report.prefs.firstDayOfWeekIdx ?? 0) || 0;
  const firstDay = new Date(`${month}-01T00:00:00Z`).getUTCDay();
  const offset = (firstDay - weekStart + 7) % 7;
  const dayCount = Number(monthUtils.lastDayOfMonth(month).slice(8, 10));
  const highestDay = Math.max(1, ...days.values());
  const cells = Array.from(
    { length: Math.ceil((offset + dayCount) / 7) * 7 },
    (_, i) => {
      const day = i - offset + 1;
      if (day < 1 || day > dayCount) return '<td></td>';
      const amount = days.get(day) ?? 0;
      const share = amount / highestDay;
      const background =
        amount === 0 ? '#f3f7f4' : share > 0.5 ? '#8fcdae' : GREEN_SOFT;
      return `<td style="padding:5px 1px;height:36px;text-align:center;vertical-align:top;background:${background};border:2px solid #ffffff;"><div style="font-size:12px;font-weight:700;color:${INK};">${day}</div><div style="font-size:9px;color:${INK};">${amount ? money(amount) : '&nbsp;'}</div></td>`;
    },
  );
  // 4 January 2026 is a Sunday.
  const weekdays = Array.from(
    { length: 7 },
    (_, i) =>
      `<th style="padding:4px 0;font-size:12px;font-weight:600;color:${MUTED};">${esc(monthUtils.format(monthUtils.addDays('2026-01-04', (weekStart + i) % 7), 'EEEEE'))}</th>`,
  ).join('');
  const weeks = Array.from(
    { length: cells.length / 7 },
    (_, i) => `<tr>${cells.slice(i * 7, i * 7 + 7).join('')}</tr>`,
  ).join('');

  const biggestRows = biggest
    .map(
      item =>
        `<tr><td style="${cell}">${esc(item.payee || item.category)}<div style="font-size:12px;color:${MUTED};">${esc(monthUtils.format(item.date, 'd MMM'))}${item.payee ? ` · ${esc(item.category)}` : ''}</div></td><td style="${cell}${number}">${money(item.amount)}</td></tr>`,
    )
    .join('');

  const title = t('BudgX report for {{month}}', {
    month: name,
    interpolation: { escapeValue: false },
  });
  const madeAt = report.madeAt.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#eef4f0;color:${INK};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<div style="max-width:600px;margin:0 auto;padding:16px 10px;"><div style="background:#ffffff;border-radius:16px;padding:20px 16px;">
<div style="font-size:13px;font-weight:700;color:${GREEN};">BudgX</div>
<h1 style="margin:4px 0 2px;font-size:24px;">${esc(name)}</h1>
<div style="font-size:12px;color:${MUTED};">${esc(t('Made on {{date}}', { date: madeAt }))}</div>
${table(`<tr>${stat(t('Income'), income)}${stat(t('Spent'), spent)}${stat(t('Income minus spending'), left, left < 0 ? RED : GREEN)}</tr>`, `margin-top:16px;border:1px solid ${LINE};`)}
${change == null ? '' : `<p style="margin:12px 0 0;font-size:14px;color:${change <= 0 ? GREEN : RED};">${esc(change <= 0 ? t('{{percent}}% less spent than in {{month}}', { percent: -change, month: monthUtils.format(before.month, 'MMMM') }) : t('{{percent}}% more spent than in {{month}}', { percent: change, month: monthUtils.format(before.month, 'MMMM') }))}</p>`}
${section(t('Last {{count}} months', { count: TREND_MONTHS }), table(trendRows))}
${categories.length ? section(t('Where the money went'), table(categoryRows)) : `<p style="font-size:14px;color:${MUTED};">${esc(t('No spending this month.'))}</p>`}
${groups.length ? section(t('Budget'), table(head([t('Category'), t('Planned'), t('Spent'), t('Left')]) + groups.map(group => budgetRow(group, true) + group.categories.map(line => budgetRow(line, false)).join('')).join('')) + `<p style="font-size:12px;color:${MUTED};">${esc(t('Refunds are taken off what was spent here.'))}</p>`) : ''}
${days.size ? section(t('Spending by day'), table(`<tr>${weekdays}</tr>${weeks}`, 'table-layout:fixed;')) : ''}
${biggest.length ? section(t('Biggest payments'), table(biggestRows)) : ''}
</div></div></body></html>`;
}

export async function makeMonthlyReport(month: string) {
  return renderMonthlyReport(await loadMonthlyReport(month));
}
