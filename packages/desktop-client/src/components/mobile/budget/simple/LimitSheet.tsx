import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import type { CategoryEntity } from '@actual-app/core/types/models';

import { FinancialText } from '#components/FinancialText';
import { BottomSheet } from '#components/mobile/BottomSheet';
import { useCategoryBudgetMenu } from '#components/mobile/budget/BudgetCell';
import { useFormat } from '#hooks/useFormat';
import { useSheetValue } from '#hooks/useSheetValue';
import { useUndo } from '#hooks/useUndo';
import { envelopeBudget, trackingBudget } from '#spreadsheet/bindings';

// 500 rupees, dollars or euros at a time.
const STEP = 500;

type LimitSheetProps = {
  category: CategoryEntity;
  month: string;
  isTracking: boolean;
  onBudgetAction: (month: string, action: string, args: unknown) => void;
};

/** Changes a category's monthly limit in steps of 500. Opens when mounted. */
export function LimitSheet({
  category,
  month,
  isTracking,
  onBudgetAction,
}: LimitSheetProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const { showUndoNotification } = useUndo();
  const openMenu = useCategoryBudgetMenu({ category, month, onBudgetAction });
  const bindings = isTracking ? trackingBudget : envelopeBudget;
  const current = Number(
    useSheetValue<'envelope-budget', 'budget'>(
      bindings.catBudgeted(category.id) as ReturnType<
        typeof envelopeBudget.catBudgeted
      >,
    ) ?? 0,
  );
  const spent = -Number(
    useSheetValue<'envelope-budget', 'sum-amount'>(
      bindings.catSumAmount(category.id) as ReturnType<
        typeof envelopeBudget.catSumAmount
      >,
    ) ?? 0,
  );
  const [isOpen, setIsOpen] = useState(true);
  const close = () => setIsOpen(false);
  const [draft, setDraft] = useState<number | null>(null);
  const limit = draft ?? current;
  const step = STEP * 10 ** format.currency.decimalPlaces;

  const save = () => {
    if (!isOpen) return;
    onBudgetAction(month, 'budget-amount', {
      category: category.id,
      amount: limit,
    });
    showUndoNotification({
      message: t('{{name}} limit set to {{amount}}', {
        name: category.name,
        amount: format(limit, 'financial-no-decimals'),
      }),
    });
    close();
  };

  const stepButton = {
    width: 56,
    height: 56,
    padding: 0,
    borderRadius: 28,
    fontSize: 26,
    fontWeight: 800,
    backgroundColor: theme.pillBackgroundLight,
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={close}
      title={category.name}
      subtitle={t('Monthly limit. {{amount}} spent so far.', {
        amount: format(spent, 'financial-no-decimals'),
      })}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          margin: '18px 0 6px',
        }}
      >
        <Button
          variant="bare"
          aria-label={t('Lower the limit')}
          isDisabled={limit <= 0}
          onPress={() => setDraft(Math.max(0, limit - step))}
          style={stepButton}
        >
          −
        </Button>
        <FinancialText
          key={limit}
          className="fx-select"
          data-testid="limit-value"
          style={{ fontSize: 34, fontWeight: 800 }}
        >
          {format(limit, 'financial-no-decimals')}
        </FinancialText>
        <Button
          variant="bare"
          aria-label={t('Raise the limit')}
          onPress={() => setDraft(limit + step)}
          style={stepButton}
        >
          +
        </Button>
      </View>
      <Button
        variant="primary"
        className="fx-save"
        isDisabled={limit === current}
        onPress={save}
        style={{
          width: '100%',
          minHeight: 54,
          marginTop: 12,
          borderRadius: 18,
          fontSize: 16.5,
          fontWeight: 800,
        }}
      >
        {limit === current ? (
          <Trans>Use − or + to change it</Trans>
        ) : (
          <Trans>Save limit</Trans>
        )}
      </Button>
      <Button
        variant="bare"
        onPress={() => {
          close();
          openMenu();
        }}
        style={{
          width: '100%',
          minHeight: 52,
          marginTop: 6,
          fontWeight: 700,
          color: theme.pageTextLight,
        }}
      >
        <Trans>Type an exact amount and more options</Trans>
      </Button>
    </BottomSheet>
  );
}
