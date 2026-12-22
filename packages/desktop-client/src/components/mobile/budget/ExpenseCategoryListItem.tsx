import { useCallback } from 'react';
import type { ComponentPropsWithoutRef } from 'react';
import { GridListItem } from 'react-aria-components';
import { useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import {
  SvgArrowThickRight,
  SvgEditPencil,
} from '@actual-app/components/icons/v1';
import { styles } from '@actual-app/components/styles';
import type { CSSProperties } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import type { BudgetType } from '@actual-app/core/server/prefs';
import type { IntegerAmount } from '@actual-app/core/shared/util';
import type { CategoryEntity } from '@actual-app/core/types/models';

import { PrivacyFilter } from '#components/PrivacyFilter';
import { useCategoriesById } from '#hooks/useCategories';
import { useFormat } from '#hooks/useFormat';
import { useNavigate } from '#hooks/useNavigate';
import { useSheetValue } from '#hooks/useSheetValue';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { useUndo } from '#hooks/useUndo';
import { collapseModals, pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';
import { envelopeBudget, trackingBudget } from '#spreadsheet/bindings';

import { useCategoryBudgetMenu } from './BudgetCell';

type ExpenseCategoryListItemProps = ComponentPropsWithoutRef<
  typeof GridListItem<CategoryEntity>
> & {
  month: string;
  isHidden: boolean;
  style?: CSSProperties;
  show3Columns: boolean;
  showBudgetedColumn: boolean;
  onEditCategory: (id: CategoryEntity['id']) => void;
  onBudgetAction: (month: string, action: string, args: unknown) => void;
};

export function ExpenseCategoryListItem({
  month,
  isHidden,
  onEditCategory,
  onBudgetAction,
  // Layout props from the list; every row uses the same card layout now.
  show3Columns: _show3Columns,
  showBudgetedColumn: _showBudgetedColumn,
  ...props
}: ExpenseCategoryListItemProps) {
  const { value: category } = props;

  const { t } = useTranslation();
  const [budgetType = 'envelope'] = useSyncedPref('budgetType');
  const format = useFormat();

  const balanceMenuModalName = `${
    budgetType as BudgetType
  }-balance-menu` as const;
  const dispatch = useDispatch();
  const { showUndoNotification } = useUndo();
  const {
    data: { list: categoriesById } = {
      list: {} as Record<string, CategoryEntity>,
    },
  } = useCategoriesById();

  const onCarryover = useCallback(
    (carryover: boolean) => {
      if (!category) {
        return;
      }
      onBudgetAction(month, 'carryover', {
        category: category.id,
        flag: carryover,
      });
    },
    [category, onBudgetAction, month],
  );

  const catBalance = useSheetValue<
    'envelope-budget' | 'tracking-budget',
    'leftover'
  >(
    budgetType === 'envelope'
      ? envelopeBudget.catBalance(category?.id)
      : trackingBudget.catBalance(category?.id),
  );

  const onTransfer = useCallback(() => {
    if (!category) {
      return;
    }
    dispatch(
      pushModal({
        modal: {
          name: 'transfer',
          options: {
            title: category.name,
            categoryId: category.id,
            month,
            amount: catBalance || 0,
            onSubmit: (amount, toCategoryId) => {
              onBudgetAction(month, 'transfer-category', {
                amount,
                from: category.id,
                to: toCategoryId,
                currencyCode: format.currency.code,
              });
              dispatch(collapseModals({ rootModalName: balanceMenuModalName }));
              showUndoNotification({
                message: t(
                  'Transferred {{amount}} from {{fromCategoryName}} to {{toCategoryName}}.',
                  {
                    amount: format(amount, 'financial'),
                    fromCategoryName: category.name,
                    toCategoryName: categoriesById[toCategoryId].name,
                  },
                ),
              });
            },
            showToBeBudgeted: true,
          },
        },
      }),
    );
  }, [
    category,
    dispatch,
    month,
    catBalance,
    onBudgetAction,
    balanceMenuModalName,
    showUndoNotification,
    categoriesById,
    format,
    t,
  ]);

  const onCover = useCallback(() => {
    if (!category) {
      return;
    }
    dispatch(
      pushModal({
        modal: {
          name: 'cover',
          options: {
            title: category.name,
            month,
            amount: catBalance,
            categoryId: category.id,
            onSubmit: (amount, fromCategoryId) => {
              onBudgetAction(month, 'cover-overspending', {
                to: category.id,
                from: fromCategoryId,
                amount,
                currencyCode: format.currency.code,
              });
              dispatch(collapseModals({ rootModalName: balanceMenuModalName }));
              showUndoNotification({
                message: t(
                  `Covered {{amount}} {{toCategoryName}} overspending from {{fromCategoryName}}.`,
                  {
                    amount: format(amount, 'financial'),
                    toCategoryName: category.name,
                    fromCategoryName: categoriesById[fromCategoryId].name,
                  },
                ),
              });
            },
          },
        },
      }),
    );
  }, [
    category,
    dispatch,
    month,
    catBalance,
    onBudgetAction,
    balanceMenuModalName,
    showUndoNotification,
    t,
    categoriesById,
    format,
  ]);

  const onFundGoal = useCallback(
    (amount: IntegerAmount) => {
      if (!category) {
        return;
      }
      onBudgetAction(month, 'transfer-available', {
        amount,
        category: category.id,
      });
      dispatch(collapseModals({ rootModalName: balanceMenuModalName }));
      showUndoNotification({
        message: t('Transferred {{amount}} to {{categoryName}}', {
          amount: format(amount, 'financial'),
          categoryName: category.name,
        }),
      });
    },
    [
      category,
      dispatch,
      month,
      onBudgetAction,
      balanceMenuModalName,
      showUndoNotification,
      t,
      format,
    ],
  );

  const onOpenBalanceMenu = useCallback(() => {
    if (!category) {
      return;
    }
    if (balanceMenuModalName === 'envelope-balance-menu') {
      dispatch(
        pushModal({
          modal: {
            name: balanceMenuModalName,
            options: {
              month,
              categoryId: category.id,
              onCarryover,
              onTransfer,
              onCover,
              onFundGoal,
            },
          },
        }),
      );
    } else {
      dispatch(
        pushModal({
          modal: {
            name: balanceMenuModalName,
            options: {
              month,
              categoryId: category.id,
              onCarryover,
            },
          },
        }),
      );
    }
  }, [
    category,
    balanceMenuModalName,
    dispatch,
    month,
    onCarryover,
    onTransfer,
    onCover,
    onFundGoal,
  ]);

  const navigate = useNavigate();
  const onShowActivity = useCallback(() => {
    if (!category) {
      return;
    }
    void navigate(`/categories/${category.id}?month=${month}`);
  }, [category, month, navigate]);

  if (!category) {
    return null;
  }

  return (
    <GridListItem
      textValue={category.name}
      data-testid="category-row"
      {...props}
    >
      <CategoryCardRow
        category={category}
        month={month}
        isHidden={isHidden}
        onEditCategory={onEditCategory}
        onBudgetAction={onBudgetAction}
        onOpenBalanceMenu={onOpenBalanceMenu}
        onShowActivity={onShowActivity}
      />
    </GridListItem>
  );
}

type CategoryCardRowProps = {
  category: CategoryEntity;
  month: string;
  isHidden: boolean;
  onEditCategory: (id: CategoryEntity['id']) => void;
  onBudgetAction: (month: string, action: string, args: unknown) => void;
  onOpenBalanceMenu: () => void;
  onShowActivity: () => void;
};

/**
 * One category as a card row: its name and what is left on the first line,
 * how that compares with the budget below, and a bar for the share spent.
 */
function CategoryCardRow({
  category,
  month,
  isHidden,
  onEditCategory,
  onBudgetAction,
  onOpenBalanceMenu,
  onShowActivity,
}: CategoryCardRowProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const [budgetType = 'envelope'] = useSyncedPref('budgetType');
  const isTracking = budgetType === 'tracking';
  const onOpenBudgetMenu = useCategoryBudgetMenu({
    category,
    month,
    onBudgetAction,
  });

  const budgeted = Number(
    useSheetValue<'envelope-budget' | 'tracking-budget', 'budget'>(
      isTracking
        ? trackingBudget.catBudgeted(category.id)
        : envelopeBudget.catBudgeted(category.id),
    ) ?? 0,
  );
  const spent = -Number(
    useSheetValue<'envelope-budget' | 'tracking-budget', 'sum-amount'>(
      isTracking
        ? trackingBudget.catSumAmount(category.id)
        : envelopeBudget.catSumAmount(category.id),
    ) ?? 0,
  );
  const balance = Number(
    useSheetValue<'envelope-budget' | 'tracking-budget', 'leftover'>(
      isTracking
        ? trackingBudget.catBalance(category.id)
        : envelopeBudget.catBalance(category.id),
    ) ?? 0,
  );
  const carryover = Boolean(
    useSheetValue<'envelope-budget' | 'tracking-budget', 'carryover'>(
      isTracking
        ? trackingBudget.catCarryover(category.id)
        : envelopeBudget.catCarryover(category.id),
    ),
  );

  const navigate = useNavigate();
  const money = (amount: number) => format(amount, 'financial-no-decimals');
  const isOver = balance < 0;
  const funds = Math.max(budgeted, balance + spent);
  const percent =
    funds > 0
      ? Math.min(100, Math.max(0, Math.round((spent / funds) * 100)))
      : spent > 0
        ? 100
        : 0;

  const isUnbudgeted = budgeted === 0;
  const status = isOver
    ? t('{{amount}} over budget', { amount: money(-balance) })
    : spent > 0
      ? t('{{amount}} spent', { amount: money(spent) })
      : t('Nothing spent yet');

  const subdued = { fontSize: 12, color: theme.pageTextSubdued };

  return (
    <View
      className="fx-list-row"
      style={{
        padding: '12px 14px',
        gap: 6,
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
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <Button
          variant="bare"
          style={{ padding: 0, minWidth: 0, justifyContent: 'flex-start' }}
          onPress={() => onEditCategory(category.id)}
        >
          <Text
            style={{
              ...styles.lineClamp(1),
              fontSize: 15,
              fontWeight: 500,
              textAlign: 'left',
            }}
            data-testid="category-name"
          >
            {category.name}
          </Text>
        </Button>
        <Button
          variant="bare"
          style={{ padding: 0, flexShrink: 0 }}
          onPress={onOpenBalanceMenu}
          aria-label={t('Open balance menu for {{categoryName}} category', {
            categoryName: category.name,
          })}
        >
          <PrivacyFilter>
            <Text
              style={{
                ...styles.tnum,
                fontSize: 15,
                fontWeight: 600,
                color: isOver ? theme.numberNegative : theme.pageText,
              }}
            >
              {carryover && (
                <SvgArrowThickRight
                  width={9}
                  height={9}
                  style={{ marginRight: 5, color: theme.pageTextSubdued }}
                />
              )}
              {isOver
                ? money(balance)
                : isUnbudgeted && balance === 0
                  ? ''
                  : t('{{amount}} left', { amount: money(balance) })}
            </Text>
          </PrivacyFilter>
        </Button>
      </View>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <Button
          variant="bare"
          style={{ padding: 0, minWidth: 0 }}
          isDisabled={spent === 0}
          onPress={onShowActivity}
          aria-label={t('Show transactions for {{categoryName}} category', {
            categoryName: category.name,
          })}
        >
          <PrivacyFilter>
            <Text
              style={{
                ...subdued,
                ...styles.tnum,
                color: isOver ? theme.numberNegative : subdued.color,
              }}
            >
              {status}
            </Text>
          </PrivacyFilter>
        </Button>
        <Button
          variant="bare"
          onPress={onOpenBudgetMenu}
          aria-label={
            isUnbudgeted
              ? t('Set a budget for {{categoryName}}', {
                  categoryName: category.name,
                })
              : t('Change the {{categoryName}} budget', {
                  categoryName: category.name,
                })
          }
          className="fx-press"
          style={{
            flexShrink: 0,
            minHeight: 36,
            padding: '0 14px',
            gap: 6,
            borderRadius: 18,
            fontSize: 13,
            fontWeight: 600,
            color: isUnbudgeted ? theme.buttonPrimaryText : theme.pageText,
            backgroundColor: isUnbudgeted
              ? theme.buttonPrimaryBackground
              : theme.pillBackgroundLight,
          }}
        >
          {isUnbudgeted ? (
            t('Set budget')
          ) : (
            <PrivacyFilter>
              <span style={styles.tnum}>{money(budgeted)}</span>
            </PrivacyFilter>
          )}
          <SvgEditPencil width={11} height={11} />
        </Button>
      </View>
      <Button
        variant="bare"
        onPress={() =>
          navigate('/transactions/new', { state: { categoryId: category.id } })
        }
        aria-label={t('Add spending to {{categoryName}}', {
          categoryName: category.name,
        })}
        className="fx-press"
        style={{
          alignSelf: 'flex-start',
          minHeight: 32,
          padding: '0 12px',
          borderRadius: 16,
          fontSize: 13,
          fontWeight: 600,
          color: theme.pageText,
          backgroundColor: theme.pillBackgroundLight,
        }}
      >
        {t('+ Add spending')}
      </Button>
      <View
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={t('Share of {{categoryName}} spent', {
          categoryName: category.name,
        })}
        className={`fx-track fx-track-thin${isOver ? ' fx-track-over' : ''}`}
      >
        <div style={{ width: `${percent}%` }} />
      </View>
    </View>
  );
}
