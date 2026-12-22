import { useMemo } from 'react';
import { Trans } from 'react-i18next';

import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import type { CalendarWidget } from '@actual-app/core/types/models';
import { format as formatDate } from 'date-fns';

import { FinancialText } from '#components/FinancialText';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { useNavigate } from '#hooks/useNavigate';
import { useSyncedPref } from '#hooks/useSyncedPref';

import { CalendarCardSkeleton } from './CalendarCardSkeleton';
import { CalendarGraph } from './graphs/CalendarGraph';
import { calendarSpreadsheet } from './spreadsheets/calendar-spreadsheet';
import { useReport } from './useReport';

/** More months than this are drawn small, two in a row. */
const FULL_SIZE_MONTHS = 3;

type SpendingCalendarProps = {
  /** The dashboard's calendar, whose saved filters are used here too. */
  widget: CalendarWidget;
  /** The first and the last month, or day, of the chosen period. */
  start: string;
  end: string;
};

/** Money in and out per day, with a calendar for every month in the period. */
export function SpendingCalendar({
  widget,
  start,
  end,
}: SpendingCalendarProps) {
  const locale = useLocale();
  const format = useFormat();
  const navigate = useNavigate();
  const [firstDayOfWeekIdx = '0'] = useSyncedPref('firstDayOfWeekIdx');

  const { conditions, conditionsOp } = widget.meta ?? {};
  const params = useMemo(
    () =>
      calendarSpreadsheet(
        start,
        end,
        conditions,
        conditionsOp,
        firstDayOfWeekIdx,
      ),
    [start, end, conditions, conditionsOp, firstDayOfWeekIdx],
  );
  const data = useReport('calendar', params);

  const months = monthUtils.rangeInclusive(
    monthUtils.getMonth(start),
    monthUtils.getMonth(end),
  );
  const isSmall = months.length > FULL_SIZE_MONTHS;
  const calendars = new Map(
    data?.calendarData.map(item => [formatDate(item.start, 'yyyy-MM'), item]),
  );
  const shown = months.map(month => calendars.get(month));
  const totalIn = shown.reduce(
    (sum, item) => sum + (item?.totalIncome ?? 0),
    0,
  );
  const totalOut = shown.reduce(
    (sum, item) => sum + (item?.totalExpense ?? 0),
    0,
  );
  const total = { fontSize: 13, fontWeight: 700 };
  const label = (month: string) =>
    monthUtils.format(month, 'MMMM yyyy', locale);

  return (
    <View
      className="fx-card"
      data-testid="spending-calendar"
      style={{ padding: '14px' }}
    >
      <Text style={{ textAlign: 'center', fontSize: 16, fontWeight: 700 }}>
        {months.length === 1
          ? label(months[0])
          : `${monthUtils.format(start, start.slice(0, 4) === end.slice(0, 4) ? 'MMM' : 'MMM yyyy', locale)} – ${monthUtils.format(end, 'MMM yyyy', locale)}`}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: '2px 18px',
          margin: '4px 0 8px',
        }}
      >
        <PrivacyFilter>
          <FinancialText style={{ ...total, color: theme.numberPositive }}>
            <Trans>
              In {{ amount: format(totalIn, 'financial-no-decimals') }}
            </Trans>
          </FinancialText>
        </PrivacyFilter>
        <PrivacyFilter>
          <FinancialText style={{ ...total, color: theme.numberNegative }}>
            <Trans>
              Out {{ amount: format(totalOut, 'financial-no-decimals') }}
            </Trans>
          </FinancialText>
        </PrivacyFilter>
      </View>
      <View
        style={{
          display: 'grid',
          gridTemplateColumns: isSmall ? 'repeat(2, minmax(0, 1fr))' : '1fr',
          gap: isSmall ? '20px 14px' : 22,
        }}
      >
        {months.map(month => {
          const calendar = calendars.get(month);
          return (
            <View key={month} data-testid="calendar-month">
              {months.length > 1 && (
                <Text
                  style={{
                    marginBottom: 4,
                    fontSize: isSmall ? 13 : 14,
                    fontWeight: 700,
                  }}
                >
                  {isSmall
                    ? monthUtils.format(month, 'MMMM', locale)
                    : label(month)}
                </Text>
              )}
              <View style={{ height: isSmall ? 170 : 290 }}>
                {calendar ? (
                  <CalendarGraph
                    data={calendar.data}
                    start={calendar.start}
                    firstDayOfWeekIdx={firstDayOfWeekIdx}
                    onDayClick={date => {
                      if (date) {
                        void navigate(
                          `/reports/calendar/${widget.id}?day=${formatDate(date, 'yyyy-MM-dd')}`,
                        );
                      }
                    }}
                  />
                ) : (
                  <CalendarCardSkeleton />
                )}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}
