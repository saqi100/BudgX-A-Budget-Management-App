import * as monthUtils from '@actual-app/core/shared/months';
import { addYears, format, parseISO, subYears } from 'date-fns';

/** Two days, both included. */
export type DateRange = { start: string; end: string };

const toDay = (date: Date) => format(date, 'yyyy-MM-dd');

/** The whole of a month as days. */
export function monthRange(month: string): DateRange {
  return {
    start: monthUtils.firstDayOfMonth(month),
    end: monthUtils.lastDayOfMonth(month),
  };
}

/**
 * The range after one of its days was changed. It never runs backwards or
 * past one year: the other day moves along when it has to.
 */
export function changeRange(
  range: DateRange,
  edge: 'start' | 'end',
  day: string,
): DateRange {
  if (edge === 'start') {
    const last = monthUtils.subDays(toDay(addYears(parseISO(day), 1)), 1);
    const end = range.end < day ? day : range.end;
    return { start: day, end: end > last ? last : end };
  }
  const first = monthUtils.addDays(toDay(subYears(parseISO(day), 1)), 1);
  const start = range.start > day ? day : range.start;
  return { start: start < first ? first : start, end: day };
}

/** The same number of days just before a range. */
export function rangeBefore({ start, end }: DateRange): DateRange {
  const days = monthUtils.differenceInCalendarDays(end, start);
  const last = monthUtils.subDays(start, 1);
  return { start: monthUtils.subDays(last, days), end: last };
}
