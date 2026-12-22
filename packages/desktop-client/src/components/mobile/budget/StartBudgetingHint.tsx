import { Trans } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { useSheetValue } from '#hooks/useSheetValue';
import { envelopeBudget, trackingBudget } from '#spreadsheet/bindings';

/** Shown while nothing is budgeted this month, to show a newcomer the one
 * step that matters. */
export function StartBudgetingHint({
  budgetType,
  onStart,
}: {
  budgetType: 'envelope' | 'tracking';
  onStart: () => void;
}) {
  const envelopeTotal = useSheetValue<'envelope-budget', 'total-budgeted'>(
    envelopeBudget.totalBudgeted,
  );
  const trackingTotal = useSheetValue<'tracking-budget', 'total-budgeted'>(
    trackingBudget.totalBudgetedExpense,
  );
  const total = Number(
    (budgetType === 'tracking' ? trackingTotal : envelopeTotal) ?? 0,
  );

  if (total !== 0) {
    return null;
  }

  return (
    <View
      style={{
        margin: '0 12px 12px',
        padding: 16,
        gap: 4,
        borderRadius: 16,
        backgroundColor: theme.noticeBackground,
      }}
    >
      <Text style={{ fontSize: 15, fontWeight: 600, color: theme.noticeText }}>
        <Trans>Start by setting your budgets</Trans>
      </Text>
      <Text style={{ fontSize: 13, lineHeight: 1.5, color: theme.noticeText }}>
        <Trans>
          Open <strong>Expenses</strong> and tap <strong>Set budget</strong> on
          a category to decide how much you can spend on it this month. Start
          with your biggest costs, like rent and food.
        </Trans>
      </Text>
      <Button
        variant="primary"
        onPress={onStart}
        style={{
          alignSelf: 'flex-start',
          minHeight: 44,
          marginTop: 8,
          padding: '0 20px',
          borderRadius: 14,
          fontWeight: 600,
        }}
      >
        <Trans>Set budgets</Trans>
      </Button>
    </View>
  );
}
