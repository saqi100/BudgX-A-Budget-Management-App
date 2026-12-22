import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';

import { useBudgetActions } from '#budget';
import { prewarmMonth } from '#components/budget/util';
import { BudgetMonthBar } from '#components/mobile/budget/simple/BudgetMonthBar';
import { useLocalPref } from '#hooks/useLocalPref';
import { useSpreadsheet } from '#hooks/useSpreadsheet';
import { useSyncedPref } from '#hooks/useSyncedPref';

/** The month for all of Insights. Shared with the Budget tab. */
export function InsightsMonthBar() {
  const spreadsheet = useSpreadsheet();
  const applyBudgetAction = useBudgetActions();
  const [budgetTypePref] = useSyncedPref('budgetType');
  const budgetType = budgetTypePref === 'tracking' ? 'tracking' : 'envelope';
  const [month = monthUtils.currentMonth(), setMonth] =
    useLocalPref('budget.startMonth');

  return (
    <View style={{ padding: '0 12px' }}>
      <BudgetMonthBar
        month={month}
        onChange={async next => {
          await prewarmMonth(budgetType, spreadsheet, next);
          setMonth(next);
        }}
        onBudgetAction={(m, type, args) =>
          applyBudgetAction.mutate({ month: m, type, args } as Parameters<
            typeof applyBudgetAction.mutate
          >[0])
        }
      />
    </View>
  );
}
