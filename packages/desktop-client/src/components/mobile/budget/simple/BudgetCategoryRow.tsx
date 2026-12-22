import { useEffect, useRef, useState } from 'react';
import { Trans } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import type { CategoryEntity } from '@actual-app/core/types/models';

import { FinancialText } from '#components/FinancialText';
import { categoryLook } from '#components/mobile/categoryLook';
import { CategoryTile } from '#components/mobile/CategoryTile';
import { ProgressBar } from '#components/mobile/ProgressBar';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useCountUp } from '#hooks/useCountUp';
import { useFormat } from '#hooks/useFormat';
import { useSheetValue } from '#hooks/useSheetValue';
import { envelopeBudget, trackingBudget } from '#spreadsheet/bindings';
import { rowEntryClass } from '#style/rowMotion';

type BudgetCategoryRowProps = {
  category: CategoryEntity;
  isTracking: boolean;
  onPress: () => void;
};

/** A category's limit, what is spent and what is left. */
export function BudgetCategoryRow({
  category,
  isTracking,
  onPress,
}: BudgetCategoryRowProps) {
  const format = useFormat();
  const rowRef = useRef<HTMLButtonElement>(null);
  const [entryClass] = useState(() => rowEntryClass(category.id));
  useEffect(() => {
    // A category added a moment ago may be out of sight.
    if (entryClass) rowRef.current?.scrollIntoView({ block: 'center' });
  }, [entryClass]);
  const bindings = isTracking ? trackingBudget : envelopeBudget;
  const planned = Number(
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
  const left = Number(
    useSheetValue<'envelope-budget', 'leftover'>(
      bindings.catBalance(category.id) as ReturnType<
        typeof envelopeBudget.catBalance
      >,
    ) ?? 0,
  );
  const shownLeft = useCountUp(left, `category-${category.id}`);
  const isOver = left < 0;
  // Money (or overspending) brought in from earlier months.
  const carried = left - (planned - spent);
  const available = planned + carried;
  const progress =
    available > 0 ? Math.min(1, spent / available) : spent > 0 ? 1 : 0;

  return (
    <Button
      ref={rowRef}
      variant="bare"
      className={entryClass}
      aria-label={category.name}
      onPress={onPress}
      style={{
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 13,
        minHeight: 56,
        padding: '11px 2px',
        justifyContent: 'flex-start',
        textAlign: 'left',
      }}
    >
      <CategoryTile name={category.name} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <Text style={{ fontWeight: 700, fontSize: 15 }}>{category.name}</Text>
          <PrivacyFilter>
            <Text
              style={{
                fontSize: 13.5,
                whiteSpace: 'nowrap',
                fontWeight: isOver ? 800 : 600,
                color: isOver ? theme.errorText : theme.pageTextLight,
              }}
            >
              {isOver ? (
                <Trans>
                  {{
                    amount: format(
                      Math.abs(shownLeft),
                      'financial-no-decimals',
                    ),
                  }}{' '}
                  over
                </Trans>
              ) : (
                <Trans>
                  {{
                    amount: format(
                      Math.abs(shownLeft),
                      'financial-no-decimals',
                    ),
                  }}{' '}
                  left
                </Trans>
              )}
            </Text>
          </PrivacyFilter>
        </View>
        <View style={{ margin: '7px 0 5px' }}>
          <ProgressBar
            value={progress}
            color={
              isOver ? theme.errorBorder : categoryLook(category.name).color
            }
          />
        </View>
        <PrivacyFilter>
          <FinancialText style={{ fontSize: 12.5, color: theme.pageTextLight }}>
            <Trans>
              {{ spent: format(spent, 'financial-no-decimals') }} of{' '}
              {{ planned: format(available, 'financial-no-decimals') }}
            </Trans>
            {carried !== 0 && (
              <Trans>
                {' '}
                · incl.{' '}
                {{
                  carried: format(carried, 'financial-no-decimals'),
                }}{' '}
                carried over
              </Trans>
            )}
          </FinancialText>
        </PrivacyFilter>
      </View>
    </Button>
  );
}
