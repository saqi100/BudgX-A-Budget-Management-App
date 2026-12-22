import * as monthUtils from '@actual-app/core/shared/months';
import type { ReportInterval, TimeFrame } from '@actual-app/core/types/models';

export type { ReportInterval };

export const REPORT_INTERVALS: readonly ReportInterval[] = [
  'Daily',
  'Weekly',
  'Monthly',
  'Quarterly',
  'Yearly',
];

export function isReportInterval(value: unknown): value is ReportInterval {
  return REPORT_INTERVALS.includes(value as ReportInterval);
}

/**
 * The range a report shows by default for an interval: enough points to read
 * a trend without crowding the axis (30 days, 12 weeks, 12 months,
 * 8 quarters or 5 years, ending with the current one).
 */
export function intervalDefaultRange(
  interval: ReportInterval,
  today: string = monthUtils.currentDay(),
): Required<TimeFrame> {
  const month = monthUtils.monthFromDate(today);
  switch (interval) {
    case 'Daily':
      // Day-shaped sliding windows keep their width and end today.
      return {
        start: monthUtils.subDays(today, 29),
        end: today,
        mode: 'sliding-window',
      };
    case 'Weekly':
      return {
        start: monthUtils.subDays(today, 12 * 7 - 1),
        end: today,
        mode: 'sliding-window',
      };
    case 'Quarterly':
      return {
        start: monthUtils.subMonths(monthUtils.quarterFromDate(month), 7 * 3),
        end: month,
        mode: 'static',
      };
    case 'Yearly':
      return {
        start: `${Number(monthUtils.getYear(month)) - 4}-01`,
        end: month,
        mode: 'static',
      };
    case 'Monthly':
    default:
      return {
        start: monthUtils.subMonths(month, 11),
        end: month,
        mode: 'sliding-window',
      };
  }
}

/** The interval a range reads best in when none was chosen. */
export function autoInterval(start: string, end: string): ReportInterval {
  const days = monthUtils.differenceInCalendarDays(
    monthUtils.isValidYearMonthDay(end) ? end : monthUtils.lastDayOfMonth(end),
    monthUtils.isValidYearMonthDay(start)
      ? start
      : monthUtils.firstDayOfMonth(start),
  );
  return days > 31 * 3 ? 'Monthly' : 'Daily';
}

/** True when the data for this interval is read day by day. */
export function isDayLevel(interval: ReportInterval) {
  return interval === 'Daily' || interval === 'Weekly';
}

/**
 * The bucket a day or month belongs to: a day, the first day of its week, a
 * month, the first month of its quarter, or a year.
 */
export function intervalKey(
  date: string,
  interval: ReportInterval,
  firstDayOfWeekIdx: string = '0',
) {
  switch (interval) {
    case 'Daily':
      return date;
    case 'Weekly':
      return monthUtils.weekFromDate(date, firstDayOfWeekIdx);
    case 'Quarterly':
      return monthUtils.quarterFromDate(date);
    case 'Yearly':
      return date.slice(0, 4);
    case 'Monthly':
    default:
      return monthUtils.getMonth(date);
  }
}

/** Every bucket from `start` to `end` (days), in order. */
export function intervalKeys(
  start: string,
  end: string,
  interval: ReportInterval,
  firstDayOfWeekIdx: string = '0',
) {
  switch (interval) {
    case 'Daily':
      return monthUtils.dayRangeInclusive(start, end);
    case 'Weekly':
      return monthUtils.weekRangeInclusive(start, end, firstDayOfWeekIdx);
    case 'Quarterly':
      return monthUtils.quarterRangeInclusive(start, end);
    case 'Yearly':
      return monthUtils.yearRangeInclusive(start, end);
    case 'Monthly':
    default:
      return monthUtils.rangeInclusive(
        monthUtils.getMonth(start),
        monthUtils.getMonth(end),
      );
  }
}

/** date-fns formats for an axis tick and a tooltip title. */
export function intervalDateFormats(interval: ReportInterval) {
  switch (interval) {
    case 'Daily':
      return { tick: 'MMM d', title: 'MMMM d, yyyy' };
    case 'Weekly':
      return { tick: 'MMM d', title: 'MMM d, yyyy' };
    case 'Quarterly':
      return { tick: "QQQ ''yy", title: 'QQQ yyyy' };
    case 'Yearly':
      return { tick: 'yyyy', title: 'yyyy' };
    case 'Monthly':
    default:
      return { tick: "MMM ''yy", title: 'MMMM yyyy' };
  }
}
