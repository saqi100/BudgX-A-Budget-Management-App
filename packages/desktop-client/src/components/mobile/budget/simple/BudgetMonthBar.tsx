import { View } from '@actual-app/components/view';
import { send } from '@actual-app/core/platform/client/connection';
import * as monthUtils from '@actual-app/core/shared/months';
import { useQuery } from '@tanstack/react-query';

import { budgetBoundsQueries } from '#budget';
import { MonthSelector } from '#components/mobile/budget/BudgetPage';
import { useLocale } from '#hooks/useLocale';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';

type BudgetMonthBarProps = {
  month: string;
  onChange: (month: string) => void;
  onBudgetAction: (month: string, action: string, args: unknown) => void;
};

/** The month in large type with arrows, as on Insights. Tap it for its menu. */
export function BudgetMonthBar({
  month,
  onChange,
  onBudgetAction,
}: BudgetMonthBarProps) {
  const locale = useLocale();
  const dispatch = useDispatch();
  const [budgetTypePref] = useSyncedPref('budgetType');
  const budgetType = budgetTypePref === 'tracking' ? 'tracking' : 'envelope';
  const { data: bounds = { start: month, end: month } } = useQuery(
    budgetBoundsQueries.bounds(),
  );

  const onEditNotes = (id: string) =>
    dispatch(
      pushModal({
        modal: {
          name: 'notes',
          options: {
            id,
            name: monthUtils.format(month, "MMMM ''yy", locale),
            onSave: async (noteId, note) => {
              await send('notes-save', { id: noteId, note });
            },
          },
        },
      }),
    );

  return (
    <View style={{ margin: '0 -12px' }}>
      <MonthSelector
        month={month}
        monthBounds={bounds}
        onOpenMonthMenu={(m: string) =>
          dispatch(
            pushModal({
              modal: {
                name: `${budgetType}-budget-month-menu`,
                options: { month: m, onBudgetAction, onEditNotes },
              },
            }),
          )
        }
        onPrevMonth={() => onChange(monthUtils.prevMonth(month))}
        onNextMonth={() => onChange(monthUtils.nextMonth(month))}
      />
    </View>
  );
}
