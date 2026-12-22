import React, { useCallback, useMemo } from 'react';
import type { CSSProperties } from 'react';
import { Trans } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { q } from '@actual-app/core/shared/query';
import type {
  CategoryEntity,
  CategoryGroupEntity,
} from '@actual-app/core/types/models';

import { MOBILE_NAV_HEIGHT } from '#components/mobile/MobileNavTabs';
import { PullToRefresh } from '#components/mobile/PullToRefresh';
import { SchedulesProvider } from '#hooks/useCachedSchedules';
import { useLocalPref } from '#hooks/useLocalPref';
import { useSyncedPref } from '#hooks/useSyncedPref';

import { ExpenseGroupList } from './ExpenseGroupList';
import { IncomeGroup } from './IncomeGroup';

export const ROW_HEIGHT = 50;

export const PILL_STYLE: CSSProperties = {
  borderRadius: 16,
  color: theme.pillText,
  backgroundColor: theme.pillBackgroundLight,
};

const TOOLBAR_BUTTON: CSSProperties = {
  minHeight: 40,
  padding: '0 14px',
  borderRadius: 20,
  fontSize: 14,
  fontWeight: 600,
  color: theme.pageText,
  backgroundColor: theme.pillBackgroundLight,
};

export function getColumnWidth({
  show3Columns = false,
  isSidebar = false,
  offset = 0,
}: {
  show3Columns?: boolean;
  isSidebar?: boolean;
  offset?: number;
} = {}) {
  // If show3Columns = 35vw | 20vw | 20vw | 20vw,
  // Else = 45vw | 25vw | 25vw,
  if (!isSidebar) {
    return show3Columns ? `${20 + offset}vw` : `${25 + offset}vw`;
  }
  return show3Columns ? `${35 + offset}vw` : `${45 + offset}vw`;
}

type BudgetGroupsProps = {
  type: string;
  categoryGroups: CategoryGroupEntity[];
  onEditCategoryGroup: (id: CategoryGroupEntity['id']) => void;
  onEditCategory: (id: CategoryEntity['id']) => void;
  month: string;
  onBudgetAction: (month: string, action: string, args: unknown) => void;
  showBudgetedColumn: boolean;
  show3Columns: boolean;
  showHiddenCategories: boolean;
  section: 'expenses' | 'income';
  onAddCategory: (
    groupId: CategoryGroupEntity['id'],
    isIncome: boolean,
  ) => void;
};

function BudgetGroups({
  categoryGroups,
  onEditCategoryGroup,
  onEditCategory,
  month,
  onBudgetAction,
  showBudgetedColumn,
  show3Columns,
  showHiddenCategories,
  section,
  onAddCategory,
}: BudgetGroupsProps) {
  const { incomeGroup, expenseGroups } = useMemo(() => {
    const categoryGroupsToDisplay = categoryGroups.filter(
      group => !group.hidden || showHiddenCategories,
    );
    return {
      incomeGroup: categoryGroupsToDisplay.find(group => group.is_income),
      expenseGroups: categoryGroupsToDisplay.filter(group => !group.is_income),
    };
  }, [categoryGroups, showHiddenCategories]);

  const [collapsedGroupIds = [], setCollapsedGroupIdsPref] =
    useLocalPref('budget.collapsed');

  const onToggleCollapse = useCallback(
    (id: CategoryGroupEntity['id']) => {
      setCollapsedGroupIdsPref(
        collapsedGroupIds.includes(id)
          ? collapsedGroupIds.filter(collapsedId => collapsedId !== id)
          : [...collapsedGroupIds, id],
      );
    },
    [collapsedGroupIds, setCollapsedGroupIdsPref],
  );

  const isCollapsed = useCallback(
    (id: CategoryGroupEntity['id']) => {
      return collapsedGroupIds.includes(id);
    },
    [collapsedGroupIds],
  );

  return (
    <View
      data-testid="budget-groups"
      style={{ flex: '1 0 auto', overflowY: 'auto', paddingBottom: 15 }}
    >
      {section === 'expenses' && (
        <ExpenseGroupList
          categoryGroups={expenseGroups}
          showBudgetedColumn={showBudgetedColumn}
          month={month}
          onEditCategoryGroup={onEditCategoryGroup}
          onEditCategory={onEditCategory}
          onBudgetAction={onBudgetAction}
          show3Columns={show3Columns}
          showHiddenCategories={showHiddenCategories}
          isCollapsed={isCollapsed}
          onToggleCollapse={onToggleCollapse}
          onAddCategory={onAddCategory}
        />
      )}

      {section === 'income' && incomeGroup && (
        <IncomeGroup
          categoryGroup={incomeGroup}
          month={month}
          showHiddenCategories={showHiddenCategories}
          onEditCategoryGroup={onEditCategoryGroup}
          onEditCategory={onEditCategory}
          onBudgetAction={onBudgetAction}
          isCollapsed={isCollapsed}
          onToggleCollapse={onToggleCollapse}
          onAddCategory={onAddCategory}
        />
      )}
    </View>
  );
}

type BudgetTableProps = {
  categoryGroups: CategoryGroupEntity[];
  month: string;
  onShowBudgetSummary: () => void;
  onBudgetAction: (month: string, action: string, args: unknown) => void;
  onRefresh: () => Promise<void>;
  onEditCategoryGroup: (id: CategoryGroupEntity['id']) => void;
  onEditCategory: (id: CategoryEntity['id']) => void;
  section: 'expenses' | 'income';
  onAddCategory: (
    groupId: CategoryGroupEntity['id'],
    isIncome: boolean,
  ) => void;
  onAddCategoryGroup: () => void;
};

export function BudgetTable({
  categoryGroups,
  month,
  onBudgetAction,
  onRefresh,
  onEditCategoryGroup,
  onEditCategory,
  section,
  onAddCategory,
  onAddCategoryGroup,
}: BudgetTableProps) {
  const { width } = useResponsive();
  const show3Columns = width >= 300;

  // let editMode = false; // neuter editMode -- sorry, not rewriting drag-n-drop right now

  const [showHiddenCategories = false, setShowHiddenCategories] = useLocalPref(
    'budget.showHiddenCategories',
  );

  const [budgetType = 'envelope'] = useSyncedPref('budgetType');

  const schedulesQuery = useMemo(() => q('schedules').select('*'), []);

  return (
    <PullToRefresh onRefresh={onRefresh}>
      <View
        data-testid="budget-table"
        style={{
          backgroundColor: theme.pageBackground,
          minHeight: '100vh',
          paddingBottom: MOBILE_NAV_HEIGHT,
        }}
      >
        {section === 'expenses' && (
          <View
            style={{
              flexDirection: 'row',
              gap: 8,
              padding: '4px 12px 0',
              flexWrap: 'wrap',
            }}
          >
            <Button
              variant="bare"
              onPress={onAddCategoryGroup}
              className="fx-press"
              style={TOOLBAR_BUTTON}
            >
              <Trans>+ Add group</Trans>
            </Button>
            <Button
              variant="bare"
              onPress={() => setShowHiddenCategories(!showHiddenCategories)}
              className="fx-press"
              style={TOOLBAR_BUTTON}
            >
              {showHiddenCategories ? (
                <Trans>Hide hidden categories</Trans>
              ) : (
                <Trans>Show hidden categories</Trans>
              )}
            </Button>
          </View>
        )}
        <SchedulesProvider query={schedulesQuery}>
          <BudgetGroups
            type={budgetType}
            categoryGroups={categoryGroups}
            showBudgetedColumn
            show3Columns={show3Columns}
            showHiddenCategories={showHiddenCategories}
            month={month}
            onEditCategoryGroup={onEditCategoryGroup}
            onEditCategory={onEditCategory}
            onBudgetAction={onBudgetAction}
            section={section}
            onAddCategory={onAddCategory}
          />
        </SchedulesProvider>
      </View>
    </PullToRefresh>
  );
}
