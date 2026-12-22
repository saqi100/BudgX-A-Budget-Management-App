import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { BigAmount } from '#components/BigAmount';
import { FinancialText } from '#components/FinancialText';
import { useFormat } from '#hooks/useFormat';
import { useSheetValue } from '#hooks/useSheetValue';
import { envelopeBudget, trackingBudget } from '#spreadsheet/bindings';

type BudgetHeroCardProps = {
  budgetType: 'envelope' | 'tracking';
  onPress: () => void;
};

/**
 * The large summary at the top of the phone budget: what is left to assign
 * (envelope) or to spend (tracking), how much of the month's money that is,
 * and the month's budgeted, spent and remaining totals.
 */
export function BudgetHeroCard({ budgetType, onPress }: BudgetHeroCardProps) {
  return budgetType === 'tracking' ? (
    <TrackingHero onPress={onPress} />
  ) : (
    <EnvelopeHero onPress={onPress} />
  );
}

function EnvelopeHero({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const format = useFormat();
  const toBudget = Number(
    useSheetValue<'envelope-budget', 'to-budget'>(envelopeBudget.toBudget) ?? 0,
  );
  const available = Number(
    useSheetValue<'envelope-budget', 'available-funds'>(
      envelopeBudget.incomeAvailable,
    ) ?? 0,
  );
  const budgeted = Math.abs(
    Number(
      useSheetValue<'envelope-budget', 'total-budgeted'>(
        envelopeBudget.totalBudgeted,
      ) ?? 0,
    ),
  );
  const spent = Math.abs(
    Number(
      useSheetValue<'envelope-budget', 'total-spent'>(
        envelopeBudget.totalSpent,
      ) ?? 0,
    ),
  );
  const left = Number(
    useSheetValue<'envelope-budget', 'total-leftover'>(
      envelopeBudget.totalBalance,
    ) ?? 0,
  );

  return (
    <HeroShell
      onPress={onPress}
      label={toBudget < 0 ? t('Overbudgeted') : t('Ready to assign')}
      amount={toBudget}
      caption={t('of {{amount}} available this month', {
        amount: format(available, 'financial-no-decimals'),
      })}
      progress={available > 0 ? budgeted / available : 0}
      stats={[
        [t('Budgeted'), budgeted],
        [t('Spent'), spent],
        [t('Left'), left],
      ]}
    />
  );
}

function TrackingHero({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const format = useFormat();
  const budgeted = Math.abs(
    Number(
      useSheetValue<'tracking-budget', 'total-budgeted'>(
        trackingBudget.totalBudgetedExpense,
      ) ?? 0,
    ),
  );
  const spent = Math.abs(
    Number(
      useSheetValue<'tracking-budget', 'total-spent'>(
        trackingBudget.totalSpent,
      ) ?? 0,
    ),
  );
  const income = Number(
    useSheetValue<'tracking-budget', 'total-income'>(
      trackingBudget.totalIncome,
    ) ?? 0,
  );
  const left = budgeted - spent;

  return (
    <HeroShell
      onPress={onPress}
      label={left < 0 ? t('Over budget') : t('Left to spend')}
      amount={left}
      caption={t('of {{amount}} budgeted this month', {
        amount: format(budgeted, 'financial-no-decimals'),
      })}
      progress={budgeted > 0 ? spent / budgeted : 0}
      stats={[
        [t('Income'), income],
        [t('Spent'), spent],
        [t('Left'), left],
      ]}
    />
  );
}

type HeroShellProps = {
  onPress: () => void;
  label: string;
  amount: number;
  caption: ReactNode;
  progress: number;
  stats: Array<[string, number]>;
};

function HeroShell({
  onPress,
  label,
  amount,
  caption,
  progress,
  stats,
}: HeroShellProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const percent = Math.round(Math.min(1, Math.max(0, progress)) * 100);

  return (
    <Button
      variant="bare"
      className="fx-card"
      aria-label={t('{{label}}: {{amount}}. Show budget summary', {
        label,
        amount: format(amount, 'financial'),
      })}
      onPress={onPress}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        textAlign: 'left',
        gap: 6,
        padding: 18,
        margin: '8px 10px 10px',
      }}
    >
      <Text
        style={{ fontSize: 14, fontWeight: 500, color: theme.pageTextLight }}
      >
        {label}
      </Text>
      <BigAmount
        value={amount}
        size={40}
        color={amount < 0 ? theme.numberNegative : theme.pageText}
      />
      <Text style={{ fontSize: 13, color: theme.pageTextLight }}>
        {caption}
      </Text>
      <View
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={t('Share of the money for this month in use')}
        className="fx-track"
        style={{ height: 6, marginTop: 8 }}
      >
        <div style={{ width: `${percent}%` }} />
      </View>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          marginTop: 8,
        }}
      >
        {stats.map(([name, value]) => (
          <View key={name} style={{ gap: 2 }}>
            <Text
              style={{
                fontSize: 12,
                fontWeight: 500,
                color: theme.pageTextSubdued,
              }}
            >
              {name}
            </Text>
            <FinancialText
              style={{
                fontSize: 15,
                fontWeight: 600,
                color: value < 0 ? theme.numberNegative : theme.pageText,
              }}
            >
              {format(value, 'financial-no-decimals')}
            </FinancialText>
          </View>
        ))}
      </View>
    </Button>
  );
}
