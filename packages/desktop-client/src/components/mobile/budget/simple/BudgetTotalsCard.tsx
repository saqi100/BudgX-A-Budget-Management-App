import { Trans } from 'react-i18next';

import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { FinancialText } from '#components/FinancialText';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useCountUp } from '#hooks/useCountUp';
import { useFormat } from '#hooks/useFormat';
import { useSheetValue } from '#hooks/useSheetValue';
import { envelopeBudget, trackingBudget } from '#spreadsheet/bindings';

/** Planned, spent and left for the month in one row. */
export function BudgetTotalsCard({ isTracking }: { isTracking: boolean }) {
  const format = useFormat();
  const envPlanned = useSheetValue<'envelope-budget', 'total-budgeted'>(
    envelopeBudget.totalBudgeted,
  );
  const envSpent = useSheetValue<'envelope-budget', 'total-spent'>(
    envelopeBudget.totalSpent,
  );
  const trkPlanned = useSheetValue<'tracking-budget', 'total-budgeted'>(
    trackingBudget.totalBudgetedExpense,
  );
  const trkSpent = useSheetValue<'tracking-budget', 'total-spent'>(
    trackingBudget.totalSpent,
  );
  const planned = Math.abs(Number((isTracking ? trkPlanned : envPlanned) ?? 0));
  const spent = Math.abs(Number((isTracking ? trkSpent : envSpent) ?? 0));
  const left = planned - spent;
  const shown = [
    useCountUp(planned, 'budget-planned'),
    useCountUp(spent, 'budget-spent'),
    useCountUp(Math.abs(left), 'budget-left'),
  ];
  const cells = [
    { label: <Trans>Planned</Trans>, value: planned },
    { label: <Trans>Spent</Trans>, value: spent },
    {
      label: left >= 0 ? <Trans>Left</Trans> : <Trans>Over</Trans>,
      value: Math.abs(left),
      isOver: left < 0,
    },
  ];
  return (
    <View
      data-testid="budget-totals"
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 12,
        padding: 18,
        marginTop: 4,
        borderRadius: 20,
        border: `1px solid ${theme.tableBorder}`,
        backgroundColor: theme.cardBackground,
      }}
    >
      {cells.map((cell, i) => (
        <View
          key={i}
          style={{
            alignItems:
              i === 0 ? 'flex-start' : i === 2 ? 'flex-end' : 'center',
          }}
        >
          <Text
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              color: theme.pageTextLight,
            }}
          >
            {cell.label}
          </Text>
          <PrivacyFilter>
            <FinancialText
              style={{
                fontSize: 20,
                fontWeight: 800,
                marginTop: 3,
                color: cell.isOver ? theme.errorText : theme.pageText,
              }}
            >
              {format(shown[i], 'financial-no-decimals')}
            </FinancialText>
          </PrivacyFilter>
        </View>
      ))}
    </View>
  );
}
