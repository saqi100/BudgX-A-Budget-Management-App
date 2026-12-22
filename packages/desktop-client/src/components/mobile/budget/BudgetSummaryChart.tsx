import { Trans, useTranslation } from 'react-i18next';

import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { Cell, Pie, PieChart } from 'recharts';

import { PrivacyFilter } from '#components/PrivacyFilter';
import { useFormat } from '#hooks/useFormat';
import { useReducedMotion } from '#hooks/useReducedMotion';
import { useSheetValue } from '#hooks/useSheetValue';
import { envelopeBudget, trackingBudget } from '#spreadsheet/bindings';

const SIZE = 132;

/**
 * This month's income split into what was spent, what is still budgeted to
 * spend, and what is left over (saved), as a small donut with a legend.
 */
export function BudgetSummaryChart({
  budgetType,
}: {
  budgetType: 'envelope' | 'tracking';
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const isReducedMotion = useReducedMotion();
  const isTracking = budgetType === 'tracking';

  const income = Math.abs(
    Number(
      useSheetValue<'envelope-budget' | 'tracking-budget', 'total-income'>(
        isTracking ? trackingBudget.totalIncome : envelopeBudget.totalIncome,
      ) ?? 0,
    ),
  );
  const spent = Math.abs(
    Number(
      useSheetValue<'envelope-budget' | 'tracking-budget', 'total-spent'>(
        isTracking ? trackingBudget.totalSpent : envelopeBudget.totalSpent,
      ) ?? 0,
    ),
  );
  const budgeted = Math.abs(
    Number(
      useSheetValue<'envelope-budget' | 'tracking-budget', 'total-budgeted'>(
        isTracking
          ? trackingBudget.totalBudgetedExpense
          : envelopeBudget.totalBudgeted,
      ) ?? 0,
    ),
  );

  const left = Math.max(0, budgeted - spent);
  const saved = Math.max(0, income - spent - left);
  const money = (amount: number) => format(amount, 'financial-no-decimals');

  const parts = [
    { id: 'spent', label: t('Spent'), value: spent, color: theme.chartSpent },
    {
      id: 'left',
      label: t('Left to spend'),
      value: left,
      color: theme.reportsGray,
    },
    { id: 'saved', label: t('Saved'), value: saved, color: theme.chartSaved },
  ];
  const visible = parts.filter(part => part.value > 0);
  const percentSpent = income > 0 ? Math.round((spent / income) * 100) : null;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        margin: '0 12px 12px',
        padding: 16,
        borderRadius: 20,
        backgroundColor: theme.cardBackground,
        border: `1px solid ${theme.tableBorder}`,
      }}
    >
      <View
        style={{ width: SIZE, height: SIZE, flexShrink: 0 }}
        role="img"
        aria-label={t(
          'Income {{income}}: spent {{spent}}, left to spend {{left}}, saved {{saved}}',
          {
            income: money(income),
            spent: money(spent),
            left: money(left),
            saved: money(saved),
          },
        )}
      >
        <PieChart width={SIZE} height={SIZE}>
          <Pie
            data={
              visible.length > 0
                ? visible
                : [{ id: 'empty', value: 1, color: theme.tableBorder }]
            }
            dataKey="value"
            innerRadius={44}
            outerRadius={62}
            paddingAngle={visible.length > 1 ? 2 : 0}
            stroke={theme.cardBackground}
            strokeWidth={2}
            startAngle={90}
            endAngle={-270}
            isAnimationActive={!isReducedMotion}
          >
            {(visible.length > 0 ? visible : [{ id: 'empty' }]).map(part => (
              <Cell
                key={part.id}
                fill={'color' in part ? part.color : theme.tableBorder}
              />
            ))}
          </Pie>
        </PieChart>
        <View
          style={{
            position: 'absolute',
            inset: 0,
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <Text style={{ ...styles.tnum, fontSize: 20, fontWeight: 700 }}>
            {percentSpent === null ? '—' : `${percentSpent}%`}
          </Text>
          <Text style={{ fontSize: 11, color: theme.pageTextSubdued }}>
            <Trans>spent</Trans>
          </Text>
        </View>
      </View>

      <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 13, fontWeight: 600 }}>
            <Trans>Income</Trans>
          </Text>
          <PrivacyFilter>
            <Text style={{ ...styles.tnum, fontSize: 13, fontWeight: 600 }}>
              {money(income)}
            </Text>
          </PrivacyFilter>
        </View>
        {parts.map(part => (
          <View
            key={part.id}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                minWidth: 0,
              }}
            >
              <View
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 3,
                  flexShrink: 0,
                  backgroundColor: part.color,
                }}
              />
              <Text style={{ fontSize: 13, color: theme.pageTextLight }}>
                {part.label}
              </Text>
            </View>
            <PrivacyFilter>
              <Text style={{ ...styles.tnum, fontSize: 13 }}>
                {money(part.value)}
              </Text>
            </PrivacyFilter>
          </View>
        ))}
      </View>
    </View>
  );
}
