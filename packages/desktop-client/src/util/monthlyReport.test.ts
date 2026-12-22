import { describe, expect, it } from 'vitest';

import { renderMonthlyReport } from './monthlyReport';
import type { MonthlyReport } from './monthlyReport';

const report: MonthlyReport = {
  month: '2026-12',
  madeAt: new Date(2026, 11, 22, 9, 30),
  trend: ['07', '08', '09', '10', '11', '12'].map((m, i) => ({
    month: `2026-${m}`,
    spent: [0, 0, 0, 0, 200000, 150000][i],
  })),
  income: 100000,
  categories: [
    { name: 'Food & <b>drink</b>', spent: 120000 },
    { name: 'Travel', spent: 30000 },
  ],
  groups: [
    {
      name: 'Usual',
      budgeted: 100000,
      spent: 120000,
      balance: -20000,
      categories: [
        { name: 'Food', budgeted: 100000, spent: 120000, balance: -20000 },
      ],
    },
  ],
  days: new Map([
    [1, 120000],
    [31, 30000],
  ]),
  biggest: [
    {
      date: '2026-12-01',
      payee: '<script>alert(1)</script>',
      category: 'Food',
      amount: 120000,
    },
  ],
  prefs: { defaultCurrencyCode: 'INR', numberFormat: 'comma-dot-in' },
};

describe('renderMonthlyReport', () => {
  const page = renderMonthlyReport(report);
  const doc = new DOMParser().parseFromString(page, 'text/html');
  const text = doc.body.textContent;

  it('shows the totals, the change and each section', () => {
    expect(doc.title).toBe('BudgX report for December 2026');
    expect(text).toContain('₹1,500');
    expect(text).toContain('-₹500');
    expect(text).toContain('25% less spent than in November');
    expect(text).toContain('-₹200');
    expect(text).toContain('80%');
    expect(text).toContain('Biggest payments');
  });

  it('treats names from statements as plain text', () => {
    expect(doc.querySelector('script, b')).toBeNull();
    expect(text).toContain('<script>alert(1)</script>');
    expect(text).toContain('Food & <b>drink</b>');
  });

  it('puts days under the right weekday', () => {
    const calendar = [...doc.querySelectorAll('table')].find(
      item => item.querySelectorAll('th').length === 7,
    )!;
    const firstWeek = [...calendar.rows[1].cells].map(c =>
      c.textContent?.trim(),
    );
    // 1 December 2026 is a Tuesday; weeks start on Sunday here.
    expect(firstWeek.slice(0, 2)).toEqual(['', '']);
    expect(firstWeek[2]).toMatch(/^1₹1,200/);
    expect(calendar.rows).toHaveLength(6);
  });

  it('works for a month with nothing in it', () => {
    const empty = renderMonthlyReport({
      ...report,
      trend: report.trend.map(item => ({ ...item, spent: 0 })),
      income: 0,
      categories: [],
      groups: [],
      days: new Map(),
      biggest: [],
    });
    expect(empty).toContain('No spending this month.');
    expect(empty).not.toMatch(/NaN|undefined|Infinity/);
  });
});
