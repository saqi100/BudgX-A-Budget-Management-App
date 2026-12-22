import type {
  DashboardWidgetEntity,
  MarkdownWidget,
  NetWorthWidget,
  SummaryWidget,
} from '@actual-app/core/types/models';
import { describe, expect, it } from 'vitest';

import {
  currentPeriod,
  restoreSavedTimeFrame,
  withDashboardInterval,
} from './dashboardInterval';

const base = { dashboard_page_id: 'p', x: 0, y: 0, width: 4, height: 2 };

const summary: SummaryWidget = {
  ...base,
  id: 's',
  type: 'summary-card',
  tombstone: false,
  meta: {
    name: 'Income',
    timeFrame: { start: '2026-01', end: '2026-05', mode: 'yearToDate' },
  },
};

const netWorth: NetWorthWidget = {
  ...base,
  id: 'n',
  type: 'net-worth-card',
  tombstone: false,
  meta: null,
};

const markdown: MarkdownWidget = {
  ...base,
  id: 'm',
  type: 'markdown-card',
  tombstone: false,
  meta: { content: 'Hello' },
};

const today = '2026-05-20';

describe('currentPeriod', () => {
  it('covers the period that contains today', () => {
    expect(currentPeriod('Daily', today)).toEqual({
      start: today,
      end: today,
      mode: 'static',
    });
    expect(currentPeriod('Weekly', today, '1').start).toBe('2026-05-18');
    expect(currentPeriod('Monthly', today)).toMatchObject({
      start: '2026-05',
      end: '2026-05',
    });
    expect(currentPeriod('Quarterly', today)).toMatchObject({
      start: '2026-04',
      end: '2026-05',
    });
    expect(currentPeriod('Yearly', today)).toMatchObject({
      start: '2026-01',
      end: '2026-05',
    });
  });
});

describe('withDashboardInterval', () => {
  it('leaves widgets as saved when no interval is chosen', () => {
    expect(withDashboardInterval(summary, null, today)).toBe(summary);
  });

  it('shows totals for the current period', () => {
    const shown = withDashboardInterval(summary, 'Quarterly', today);
    expect(shown.meta?.timeFrame).toEqual({
      start: '2026-04',
      end: '2026-05',
      mode: 'static',
    });
    expect(shown.meta?.name).toBe('Income');
  });

  it('shows trends by the chosen interval', () => {
    const shown = withDashboardInterval(netWorth, 'Weekly', today);
    expect(shown.meta?.interval).toBe('Weekly');
    expect(shown.meta?.timeFrame?.end).toBe(today);
  });

  it('does not touch widgets without a time range', () => {
    expect(withDashboardInterval(markdown, 'Yearly', today)).toBe(markdown);
  });
});

describe('restoreSavedTimeFrame', () => {
  it('keeps the saved range when only the name changed', () => {
    const shown = withDashboardInterval(summary, 'Daily', today);
    const renamed = { ...shown.meta, name: 'Money in' };
    const saved = restoreSavedTimeFrame(
      summary.meta,
      shown.meta,
      renamed,
    ) as DashboardWidgetEntity['meta'] & { timeFrame?: unknown };
    expect(saved).toMatchObject({
      name: 'Money in',
      timeFrame: summary.meta?.timeFrame,
    });
  });

  it('saves a range the user picked', () => {
    const shown = withDashboardInterval(summary, 'Daily', today);
    const picked = {
      ...shown.meta,
      timeFrame: { start: '2025-01', end: '2025-12', mode: 'static' as const },
    };
    expect(restoreSavedTimeFrame(summary.meta, shown.meta, picked)).toEqual(
      picked,
    );
  });
});
