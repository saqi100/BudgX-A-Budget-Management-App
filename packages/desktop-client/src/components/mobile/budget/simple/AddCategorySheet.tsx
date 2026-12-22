import { useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Input } from '@actual-app/components/input';
import { Text } from '@actual-app/components/text';
import { View } from '@actual-app/components/view';
import { amountToInteger, toRelaxedNumber } from '@actual-app/core/shared/util';
import type { CategoryGroupEntity } from '@actual-app/core/types/models';

import {
  useCreateCategoryGroupMutation,
  useCreateCategoryMutation,
} from '#budget';
import { Chip } from '#components/mobile/add/Chip';
import { BottomSheet } from '#components/mobile/BottomSheet';
import { useFormat } from '#hooks/useFormat';
import { addNotification } from '#notifications/notificationsSlice';
import { useDispatch } from '#redux';
import { markAdded } from '#style/rowMotion';

type AddCategorySheetProps = {
  isOpen: boolean;
  onClose: () => void;
  /** The spending groups a category can go in. */
  groups: CategoryGroupEntity[];
  onSetLimit: (categoryId: string, amount: number) => void;
};

/** Adds a spending category: its name, monthly limit and group. */
export function AddCategorySheet({
  isOpen,
  onClose,
  groups,
  onSetLimit,
}: AddCategorySheetProps) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { decimalPlaces } = useFormat().currency;
  const createCategory = useCreateCategoryMutation();
  const createGroup = useCreateCategoryGroupMutation();
  const [name, setName] = useState('');
  const [limit, setLimit] = useState('');
  const [chosenGroup, setChosenGroup] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);

  const groupId = chosenGroup ?? groups[0]?.id;
  const cleanName = name.trim();
  const amount = limit.trim() ? toRelaxedNumber(limit) : 0;
  const isTaken = groups.some(group =>
    group.categories?.some(
      category => category.name.toLowerCase() === cleanName.toLowerCase(),
    ),
  );
  const problem = !cleanName
    ? t('Enter a name')
    : isTaken
      ? t('You already have this category')
      : !Number.isFinite(amount) || amount < 0
        ? t('Enter the limit as a number')
        : null;

  const close = () => {
    setName('');
    setLimit('');
    setChosenGroup(null);
    onClose();
  };

  const save = async () => {
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    setIsSaving(true);
    try {
      const id = await createCategory.mutateAsync({
        name: cleanName,
        groupId:
          groupId ??
          (await createGroup.mutateAsync({ name: t('Usual Expenses') })),
        isIncome: false,
        isHidden: false,
      });
      markAdded(id);
      if (amount > 0) onSetLimit(id, amountToInteger(amount, decimalPlaces));
      dispatch(
        addNotification({
          notification: {
            type: 'message',
            timeout: 3000,
            message: t('Added {{name}}', { name: cleanName }),
          },
        }),
      );
      close();
    } catch {
      // The mutation has already said what went wrong; keep what was typed.
    }
    isSavingRef.current = false;
    setIsSaving(false);
  };

  const label = {
    display: 'block',
    margin: '16px 0 6px',
    fontSize: 13.5,
    fontWeight: 700,
  };
  const field = {
    width: '100%',
    boxSizing: 'border-box' as const,
    height: 48,
    borderRadius: 14,
    padding: '0 16px',
    fontSize: 16,
  };

  return (
    <BottomSheet isOpen={isOpen} onClose={close} title={t('Add category')}>
      <Text style={label}>
        <Trans>Name</Trans>
      </Text>
      <Input
        aria-label={t('Name')}
        maxLength={40}
        placeholder={t('e.g. Pets')}
        value={name}
        onChangeValue={setName}
        style={field}
      />
      <Text style={label}>
        <Trans>Monthly limit (optional)</Trans>
      </Text>
      <Input
        aria-label={t('Monthly limit')}
        inputMode="decimal"
        placeholder="0"
        value={limit}
        onChangeValue={setLimit}
        style={field}
      />
      {groups.length > 1 && (
        <>
          <Text style={label}>
            <Trans>Group</Trans>
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
            {groups.map(group => (
              <Chip
                key={group.id}
                isSelected={group.id === groupId}
                onPress={() => setChosenGroup(group.id)}
              >
                {group.name}
              </Chip>
            ))}
          </View>
        </>
      )}
      <Button
        variant="primary"
        className="fx-save"
        isDisabled={problem != null || isSaving}
        onPress={() => void save()}
        style={{
          width: '100%',
          minHeight: 54,
          marginTop: 20,
          borderRadius: 18,
          fontSize: 16.5,
          fontWeight: 800,
        }}
      >
        {problem ?? t('Add category')}
      </Button>
    </BottomSheet>
  );
}
