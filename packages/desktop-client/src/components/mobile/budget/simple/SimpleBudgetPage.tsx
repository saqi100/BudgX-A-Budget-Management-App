import { useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import type { CategoryEntity } from '@actual-app/core/types/models';

import { useBudgetActions } from '#budget';
import { prewarmMonth } from '#components/budget/util';
import { MobilePageHeader, Page } from '#components/Page';
import { useCategories } from '#hooks/useCategories';
import { useLocalPref } from '#hooks/useLocalPref';
import { SheetNameProvider } from '#hooks/useSheetName';
import { useSpreadsheet } from '#hooks/useSpreadsheet';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { daysLeftInMonth } from '#util/daysLeft';

import { AddCategorySheet } from './AddCategorySheet';
import { BudgetCategoryRow } from './BudgetCategoryRow';
import { BudgetMonthBar } from './BudgetMonthBar';
import { BudgetTotalsCard } from './BudgetTotalsCard';
import { LimitSheet } from './LimitSheet';

/** The month's plan: totals, then every spending category with its limit. */
export function SimpleBudgetPage() {
  const { t } = useTranslation();
  const spreadsheet = useSpreadsheet();
  const applyBudgetAction = useBudgetActions();
  const [budgetTypePref] = useSyncedPref('budgetType');
  const isTracking = budgetTypePref === 'tracking';
  const [month = monthUtils.currentMonth(), setMonth] =
    useLocalPref('budget.startMonth');
  const [isAdding, setIsAdding] = useState(false);
  const [editing, setEditing] = useState<{
    category: CategoryEntity;
    openCount: number;
  } | null>(null);
  const { data: { grouped } = { grouped: [] } } = useCategories();

  useEffect(() => {
    void prewarmMonth(isTracking ? 'tracking' : 'envelope', spreadsheet, month);
  }, [isTracking, spreadsheet, month]);

  const categories = grouped
    .filter(g => !g.is_income && !g.hidden)
    .flatMap(g => g.categories ?? [])
    .filter(c => !c.hidden);

  const onBudgetAction = (m: string, type: string, args: unknown) =>
    applyBudgetAction.mutate({ month: m, type, args } as Parameters<
      typeof applyBudgetAction.mutate
    >[0]);

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Budget')}
          subtitle={
            month === monthUtils.currentMonth()
              ? t('{{count}} days left', { count: daysLeftInMonth() })
              : undefined
          }
        />
      }
      padding={20}
    >
      <SheetNameProvider name={monthUtils.sheetForMonth(month)}>
        <View
          data-testid="simple-budget"
          className="fx-stagger"
          style={{ paddingBottom: 160, flexShrink: 0 }}
        >
          <BudgetMonthBar
            month={month}
            onBudgetAction={onBudgetAction}
            onChange={setMonth}
          />
          <BudgetTotalsCard isTracking={isTracking} />

          <Text
            style={{
              fontSize: 13,
              color: theme.pageTextLight,
              margin: '12px 2px 4px',
            }}
          >
            <Trans>Tap a category to change its monthly limit.</Trans>
          </Text>

          {categories.map(category => (
            <BudgetCategoryRow
              key={category.id}
              category={category}
              isTracking={isTracking}
              onPress={() =>
                setEditing(last => ({
                  category,
                  openCount: (last?.openCount ?? 0) + 1,
                }))
              }
            />
          ))}

          <Button
            variant="bare"
            onPress={() => setIsAdding(true)}
            style={{
              minHeight: 44,
              marginTop: 14,
              fontWeight: 700,
              color: theme.pageTextLink,
            }}
          >
            <Trans>+ Add category</Trans>
          </Button>
          <AddCategorySheet
            isOpen={isAdding}
            onClose={() => setIsAdding(false)}
            groups={grouped.filter(g => !g.is_income && !g.hidden)}
            onSetLimit={(category, amount) =>
              onBudgetAction(month, 'budget-amount', { category, amount })
            }
          />
          {editing && (
            <LimitSheet
              key={editing.openCount}
              category={editing.category}
              month={month}
              isTracking={isTracking}
              onBudgetAction={onBudgetAction}
            />
          )}
        </View>
      </SheetNameProvider>
    </Page>
  );
}
