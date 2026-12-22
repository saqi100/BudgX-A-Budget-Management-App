import * as monthUtils from '@actual-app/core/shared/months';
import type {
  DashboardWidgetEntity,
  TimeFrame,
} from '@actual-app/core/types/models';

import type { DateRange } from './customRange';
import { autoInterval, intervalDefaultRange } from './reportInterval';
import type { ReportInterval } from './reportInterval';

/**
 * The current period of an interval: today, this week, this month, this
 * quarter or this year so far. Totals (income, expenses) use this.
 */
export function currentPeriod(
  interval: ReportInterval,
  today: string = monthUtils.currentDay(),
  firstDayOfWeekIdx: string = '0',
): TimeFrame {
  const month = monthUtils.monthFromDate(today);
  switch (interval) {
    case 'Daily':
      return { start: today, end: today, mode: 'static' };
    case 'Weekly':
      return {
        start: monthUtils.weekFromDate(today, firstDayOfWeekIdx),
        end: today,
        mode: 'static',
      };
    case 'Quarterly':
      return {
        start: monthUtils.getQuarterStart(month),
        end: month,
        mode: 'static',
      };
    case 'Yearly':
      return {
        start: monthUtils.getYearStart(month),
        end: month,
        mode: 'static',
      };
    case 'Monthly':
    default:
      return { start: month, end: month, mode: 'static' };
  }
}

/**
 * A widget as shown while the dashboard's interval switch is set. Totals
 * cover the current period; trends show the interval's usual range, one
 * point per period. Widgets without a time range (text, spending pace,
 * custom reports) are left as saved. Only the copy shown changes: nothing is
 * saved.
 */
export function withDashboardInterval<Widget extends DashboardWidgetEntity>(
  widget: Widget,
  interval: ReportInterval | null,
  today: string = monthUtils.currentDay(),
  firstDayOfWeekIdx: string = '0',
): Widget {
  if (!interval) return widget;
  switch (widget.type) {
    case 'summary-card':
    case 'cash-flow-card':
      return {
        ...widget,
        meta: {
          ...widget.meta,
          timeFrame: currentPeriod(interval, today, firstDayOfWeekIdx),
        },
      };
    case 'net-worth-card':
      return {
        ...widget,
        meta: {
          ...widget.meta,
          timeFrame: intervalDefaultRange(interval, today),
          interval,
        },
      };
    default:
      return widget;
  }
}

/** A widget as shown for chosen dates. Only the copy shown changes. */
export function withDateRange<Widget extends DashboardWidgetEntity>(
  widget: Widget,
  { start, end }: DateRange,
): Widget {
  const timeFrame: TimeFrame = { start, end, mode: 'static' };
  switch (widget.type) {
    case 'summary-card':
    case 'cash-flow-card':
      return { ...widget, meta: { ...widget.meta, timeFrame } };
    case 'net-worth-card':
      return {
        ...widget,
        meta: {
          ...widget.meta,
          timeFrame,
          interval: autoInterval(start, end),
        },
      };
    default:
      return widget;
  }
}

type WidgetMeta = DashboardWidgetEntity['meta'];

function field(meta: WidgetMeta, key: 'timeFrame' | 'interval') {
  return meta && key in meta
    ? (meta as Record<string, unknown>)[key]
    : undefined;
}

/**
 * Saves a change to a widget shown with the dashboard's interval (such as a
 * rename) without also saving the interval's range in place of its own.
 */
export function restoreSavedTimeFrame(
  saved: WidgetMeta,
  shown: WidgetMeta,
  changed: WidgetMeta,
): WidgetMeta {
  if (!changed || saved === shown) return changed;
  const next: Record<string, unknown> = { ...changed };
  for (const key of ['timeFrame', 'interval'] as const) {
    if (field(changed, key) === field(shown, key)) {
      next[key] = field(saved, key);
    }
  }
  return next as WidgetMeta;
}
