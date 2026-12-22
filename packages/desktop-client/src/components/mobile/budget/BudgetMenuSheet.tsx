import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import type { MenuItemObject } from '@actual-app/components/menu';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import { amountToInteger, integerToAmount } from '@actual-app/core/shared/util';
import type { CategoryEntity, NoteEntity } from '@actual-app/core/types/models';

import { MobileSheet } from '#components/mobile/MobileSheet';
import { MobileSheetMenuRows } from '#components/mobile/MobileSheetMenuRows';
import { MobileSheetNotes } from '#components/mobile/MobileSheetNotes';
import { MobileSheetRow } from '#components/mobile/MobileSheetRow';
import { MobileSheetSection } from '#components/mobile/MobileSheetSection';
import { AmountInput } from '#components/mobile/transactions/AmountInput';
import { CALCULATOR_KEYBOARD_HEIGHT } from '#components/mobile/transactions/CalculatorKeyboard';
import { useCategory } from '#hooks/useCategory';
import { useFeatureFlag } from '#hooks/useFeatureFlag';
import { useNotes } from '#hooks/useNotes';
import type { Modal as ModalType } from '#modals/modalsSlice';

type BudgetMenuSheetProps = {
  name: Extract<
    ModalType['name'],
    'envelope-budget-menu' | 'tracking-budget-menu'
  >;
  categoryId: CategoryEntity['id'];
  month: string;
  budgeted: number;
  items: MenuItemObject<string>[];
  onMenuSelect: (name: string) => void;
  onUpdateBudget: (amount: number) => void;
  onEditNotes: (id: NoteEntity['id'], month: string) => void;
};

export function BudgetMenuSheet({
  name,
  categoryId,
  month,
  budgeted,
  items,
  onMenuSelect,
  onUpdateBudget,
  onEditNotes,
}: BudgetMenuSheetProps) {
  const { t } = useTranslation();
  const { data: category } = useCategory(categoryId);
  const isMobileCalculatorEnabled = useFeatureFlag('mobileCalculator');
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);
  const notesId = `${categoryId}-${month}`;
  const notes = useNotes(notesId);

  if (!category) {
    return null;
  }

  return (
    <MobileSheet
      name={name}
      title={category.name}
      wrapperStyle={{
        paddingBottom: isCalculatorOpen ? CALCULATOR_KEYBOARD_HEIGHT : 0,
      }}
    >
      {({ close }) => (
        <>
          <View
            style={{
              justifyContent: 'center',
              alignItems: 'center',
              padding: `${spacing.xs}px ${spacing.md}px ${spacing.md}px`,
            }}
          >
            <Text
              style={{
                ...styles.smallText,
                color: theme.pageTextLight,
                marginBottom: spacing.xxs,
              }}
            >
              {budgeted === 0 ? (
                <Trans>How much can you spend on this in a month?</Trans>
              ) : (
                <Trans>Monthly budget</Trans>
              )}
            </Text>
            <AmountInput
              // Nothing set yet: open straight on the amount, ready to type.
              autoFocus={budgeted === 0}
              wholeUnits
              value={integerToAmount(budgeted)}
              onEnter={close}
              onChange={amount => onUpdateBudget(amountToInteger(amount))}
              onFocus={() => setIsCalculatorOpen(isMobileCalculatorEnabled)}
              onBlur={() => setIsCalculatorOpen(false)}
              data-testid="budget-amount"
              variant="large"
            />
            <Button
              variant="primary"
              onPress={close}
              style={{
                alignSelf: 'stretch',
                minHeight: 48,
                marginTop: spacing.md,
                borderRadius: 14,
                fontSize: 16,
                fontWeight: 600,
              }}
            >
              <Trans>Done</Trans>
            </Button>
          </View>
          {notes && <MobileSheetNotes notes={notes} />}

          <MobileSheetSection>
            <MobileSheetRow
              label={t('Edit notes')}
              onPress={() => onEditNotes(notesId, month)}
            />
            <MobileSheetMenuRows
              items={items}
              onSelect={itemName => {
                onMenuSelect(itemName);
                close();
              }}
            />
          </MobileSheetSection>
        </>
      )}
    </MobileSheet>
  );
}
