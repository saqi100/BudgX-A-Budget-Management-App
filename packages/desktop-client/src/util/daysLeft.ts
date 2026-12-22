import * as monthUtils from '@actual-app/core/shared/months';

/** Days left in the current month, counting today, so never less than 1. */
export function daysLeftInMonth() {
  const today = monthUtils.currentDay();
  return (
    monthUtils.differenceInCalendarDays(
      monthUtils.lastDayOfMonth(monthUtils.monthFromDate(today)),
      today,
    ) + 1
  );
}
