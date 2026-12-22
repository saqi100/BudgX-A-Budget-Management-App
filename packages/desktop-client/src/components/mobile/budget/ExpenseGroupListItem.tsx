import { useCallback, useMemo } from 'react';
import type { ComponentPropsWithoutRef } from 'react';
import { GridListItem } from 'react-aria-components';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgExpandArrow } from '@actual-app/components/icons/v0';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import type {
  CategoryEntity,
  CategoryGroupEntity,
} from '@actual-app/core/types/models';
import { css } from '@emotion/css';

import { PrivacyFilter } from '#components/PrivacyFilter';
import { useFormat } from '#hooks/useFormat';
import { useSheetValue } from '#hooks/useSheetValue';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { envelopeBudget, trackingBudget } from '#spreadsheet/bindings';

import { ExpenseCategoryList } from './ExpenseCategoryList';

type ExpenseGroupListItemProps = ComponentPropsWithoutRef<
  typeof GridListItem<CategoryGroupEntity>
> & {
  month: string;
  showHiddenCategories: boolean;
  onEditCategoryGroup: (id: CategoryGroupEntity['id']) => void;
  onEditCategory: (id: string) => void;
  onBudgetAction: (month: string, action: string, args: unknown) => void;
  isCollapsed: (id: CategoryGroupEntity['id']) => boolean;
  onToggleCollapse: (id: CategoryGroupEntity['id']) => void;
  showBudgetedColumn: boolean;
  show3Columns: boolean;
  isHidden: boolean;
  onAddCategory: (
    groupId: CategoryGroupEntity['id'],
    isIncome: boolean,
  ) => void;
};

export function ExpenseGroupListItem({
  onEditCategoryGroup,
  onEditCategory,
  month,
  onBudgetAction,
  showBudgetedColumn,
  show3Columns,
  showHiddenCategories,
  isCollapsed,
  onToggleCollapse,
  isHidden,
  onAddCategory,
  ...props
}: ExpenseGroupListItemProps) {
  const { value: categoryGroup } = props;

  const categories = useMemo(
    () =>
      !categoryGroup || isCollapsed(categoryGroup.id)
        ? []
        : (categoryGroup.categories?.filter(
            category => !category.hidden || showHiddenCategories,
          ) ?? []),
    [categoryGroup, isCollapsed, showHiddenCategories],
  );

  const shouldHideCategory = useCallback(
    (category: CategoryEntity) => {
      return !!(category.hidden || categoryGroup?.hidden);
    },
    [categoryGroup?.hidden],
  );

  if (!categoryGroup) {
    return null;
  }

  return (
    <GridListItem textValue={categoryGroup.name} {...props}>
      <View style={{ padding: '0 12px' }}>
        <ExpenseGroupHeader
          categoryGroup={categoryGroup}
          month={month}
          showBudgetedColumn={showBudgetedColumn}
          show3Columns={show3Columns}
          onEditCategoryGroup={onEditCategoryGroup}
          isCollapsed={isCollapsed}
          onToggleCollapse={onToggleCollapse}
          isHidden={isHidden}
          onAddCategory={onAddCategory}
        />

        {categories.length > 0 && (
          <View className="fx-list">
            <ExpenseCategoryList
              categoryGroup={categoryGroup}
              categories={categories}
              month={month}
              onEditCategory={onEditCategory}
              onBudgetAction={onBudgetAction}
              shouldHideCategory={shouldHideCategory}
              show3Columns={show3Columns}
              showBudgetedColumn={showBudgetedColumn}
            />
          </View>
        )}
      </View>
    </GridListItem>
  );
}

/** The small uppercase heading above a group, as in "ESSENTIALS". */
export const SECTION_LABEL_STYLE = {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: theme.pageTextSubdued,
  padding: '18px 6px 8px',
} as const;

type ExpenseGroupHeaderProps = {
  categoryGroup: CategoryGroupEntity;
  month: string;
  onEditCategoryGroup: (id: CategoryGroupEntity['id']) => void;
  isCollapsed: (id: CategoryGroupEntity['id']) => boolean;
  onToggleCollapse: (id: CategoryGroupEntity['id']) => void;
  show3Columns: boolean;
  showBudgetedColumn: boolean;
  isHidden: boolean;
  onAddCategory: (
    groupId: CategoryGroupEntity['id'],
    isIncome: boolean,
  ) => void;
};

export function ExpenseGroupHeader({
  categoryGroup,
  onEditCategoryGroup,
  isCollapsed,
  onToggleCollapse,
  isHidden,
  onAddCategory,
}: ExpenseGroupHeaderProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const [budgetType = 'envelope'] = useSyncedPref('budgetType');
  const balance = Number(
    useSheetValue<'envelope-budget' | 'tracking-budget', 'group-leftover'>(
      budgetType === 'tracking'
        ? trackingBudget.groupBalance(categoryGroup.id)
        : envelopeBudget.groupBalance(categoryGroup.id),
    ) ?? 0,
  );
  const collapsed = isCollapsed(categoryGroup.id);

  return (
    <View
      data-testid="category-group-row"
      className="fx-section-label"
      style={{
        ...SECTION_LABEL_STYLE,
        textTransform: 'none',
        letterSpacing: 0,
        fontSize: 17,
        fontWeight: 650,
        color: theme.pageText,
        padding: '20px 6px 10px',
        gap: 8,
        opacity: isHidden ? 0.5 : undefined,
      }}
    >
      {/* Hidden drag button */}
      <Button
        slot="drag"
        style={{
          opacity: 0,
          width: 1,
          height: 1,
          position: 'absolute',
          overflow: 'hidden',
        }}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', minWidth: 0 }}>
        <Button
          variant="bare"
          aria-label={collapsed ? t('Expand group') : t('Collapse group')}
          className={css({
            flexShrink: 0,
            padding: '4px 6px 4px 0',
            color: 'inherit',
            '&[data-pressed]': { backgroundColor: 'transparent' },
          })}
          onPress={() => onToggleCollapse(categoryGroup.id)}
        >
          <SvgExpandArrow
            width={7}
            height={7}
            style={{
              flexShrink: 0,
              transition: 'transform .1s',
              transform: collapsed ? 'rotate(-90deg)' : '',
            }}
          />
        </Button>
        <Button
          variant="bare"
          style={{
            padding: 0,
            minWidth: 0,
            color: 'inherit',
            textTransform: 'inherit',
            letterSpacing: 'inherit',
            fontSize: 'inherit',
            fontWeight: 'inherit',
          }}
          onPress={() => onEditCategoryGroup(categoryGroup.id)}
        >
          <Text
            style={{ ...styles.lineClamp(1), textAlign: 'left' }}
            data-testid="category-group-name"
          >
            {categoryGroup.name}
          </Text>
        </Button>
      </View>
      <PrivacyFilter>
        <Text
          style={{
            ...styles.tnum,
            marginLeft: 'auto',
            fontSize: 13,
            fontWeight: 500,
            color: balance < 0 ? theme.numberNegative : theme.pageTextSubdued,
          }}
        >
          {t('{{amount}} left', {
            amount: format(balance, 'financial-no-decimals'),
          })}
        </Text>
      </PrivacyFilter>
      <Button
        variant="bare"
        aria-label={t('Add a category to {{group}}', {
          group: categoryGroup.name,
        })}
        onPress={() => onAddCategory(categoryGroup.id, false)}
        className="fx-press"
        style={{
          flexShrink: 0,
          minHeight: 32,
          padding: '0 12px',
          borderRadius: 16,
          fontSize: 13,
          fontWeight: 600,
          color: theme.pageText,
          backgroundColor: theme.pillBackgroundLight,
        }}
      >
        <Trans>+ Category</Trans>
      </Button>
    </View>
  );
}
