import { useEffect } from 'react';

import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import { useQuery } from '@tanstack/react-query';

import { budgetBoundsQueries, useBudgetActions } from '#budget';
import { clampMonth } from '#components/budget/MonthsContext';
import { prewarmMonth } from '#components/budget/util';
import { useLocalPref } from '#hooks/useLocalPref';
import { useNavigate } from '#hooks/useNavigate';
import { SheetNameProvider } from '#hooks/useSheetName';
import { useSpreadsheet } from '#hooks/useSpreadsheet';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';

import { BudgetHeroCard } from './BudgetHeroCard';
import { Banners } from './BudgetPage';
import { BudgetSummaryChart } from './BudgetSummaryChart';
import { StartBudgetingHint } from './StartBudgetingHint';

/** The month at a glance: budget card, income ring and alerts, for the
 * month picked at the top of Insights. */
export function BudgetGlance() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const spreadsheet = useSpreadsheet();
  const applyBudgetAction = useBudgetActions();
  const [budgetTypePref] = useSyncedPref('budgetType');
  const budgetType = budgetTypePref === 'tracking' ? 'tracking' : 'envelope';
  const [month = monthUtils.currentMonth()] = useLocalPref('budget.startMonth');
  const { data: loadedBounds } = useQuery(budgetBoundsQueries.bounds());

  useEffect(() => {
    if (loadedBounds) {
      void prewarmMonth(
        budgetType,
        spreadsheet,
        clampMonth(month, loadedBounds),
      );
    }
  }, [budgetType, spreadsheet, month, loadedBounds]);

  const onBudgetAction = async (m: string, type: string, args?: unknown) => {
    applyBudgetAction.mutate({ month: m, type, args } as Parameters<
      typeof applyBudgetAction.mutate
    >[0]);
  };

  const onShowSummary = () =>
    dispatch(
      pushModal({
        modal:
          budgetType === 'tracking'
            ? { name: 'tracking-budget-summary', options: { month } }
            : {
                name: 'envelope-budget-summary',
                options: { month, onBudgetAction },
              },
      }),
    );

  return (
    <SheetNameProvider name={monthUtils.sheetForMonth(month)}>
      <View style={{ '& > *': { flexShrink: 0 } }}>
        <BudgetHeroCard budgetType={budgetType} onPress={onShowSummary} />
        <BudgetSummaryChart budgetType={budgetType} />
        <StartBudgetingHint
          budgetType={budgetType}
          onStart={() => navigate('/budget')}
        />
        <Banners month={month} onBudgetAction={onBudgetAction} />
      </View>
    </SheetNameProvider>
  );
}
