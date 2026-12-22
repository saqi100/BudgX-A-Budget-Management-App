import { useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Input } from '@actual-app/components/input';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { Toggle } from '@actual-app/components/toggle';
import { View } from '@actual-app/components/view';
import { toRelaxedNumber } from '@actual-app/core/shared/util';

import { useCreateAccountMutation } from '#accounts';
import { Chip } from '#components/mobile/add/Chip';
import { BottomSheet } from '#components/mobile/BottomSheet';
import { validateAccountName } from '#components/util/accountValidation';
import { useAccounts } from '#hooks/useAccounts';
import { useUndo } from '#hooks/useUndo';
import { markAdded } from '#style/rowMotion';

type AccountType = 'bank' | 'wallet' | 'card' | 'savings' | 'loan';

type AddAccountSheetProps = { isOpen: boolean; onClose: () => void };

/** Adds an account: pick what it is, then its name and what is in it. */
export function AddAccountSheet({ isOpen, onClose }: AddAccountSheetProps) {
  const { t } = useTranslation();
  const { data: accounts = [] } = useAccounts();
  const { showUndoNotification } = useUndo();
  const createAccount = useCreateAccountMutation();
  const [type, setType] = useState<AccountType>('bank');
  // Null until the person types: the name then follows the chosen type.
  const [typedName, setTypedName] = useState<string | null>(null);
  const [balance, setBalance] = useState('');
  const [isCounted, setIsCounted] = useState(true);

  const types: Array<{ id: AccountType; label: string }> = [
    { id: 'bank', label: t('Bank account') },
    { id: 'wallet', label: t('UPI / cash wallet') },
    { id: 'card', label: t('Credit card') },
    { id: 'savings', label: t('Savings') },
    { id: 'loan', label: t('Loan') },
  ];
  const name = (
    typedName ??
    types.find(option => option.id === type)?.label ??
    ''
  ).trim();
  const isOwed = type === 'card' || type === 'loan';
  const amount = balance.trim() ? toRelaxedNumber(balance) : 0;
  const problem =
    validateAccountName(name, '', accounts) ||
    (Number.isFinite(amount) ? null : t('Enter the amount as a number'));

  const isSavingRef = useRef(false);

  const close = () => {
    setType('bank');
    setTypedName(null);
    setBalance('');
    setIsCounted(true);
    onClose();
  };

  const save = () => {
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    createAccount.mutate(
      {
        name,
        balance: isOwed ? -Math.abs(amount) : amount,
        offBudget: !isCounted,
      },
      {
        onSuccess: id => {
          markAdded(id);
          showUndoNotification({ message: t('Added {{name}}', { name }) });
          close();
        },
        onSettled: () => {
          isSavingRef.current = false;
        },
      },
    );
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
    <BottomSheet
      isOpen={isOpen}
      onClose={close}
      title={t('Add account')}
      subtitle={t('You add it yourself. BudgX never asks for a bank login.')}
    >
      <Text style={label}>
        <Trans>What is it?</Trans>
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {types.map(option => (
          <Chip
            key={option.id}
            isSelected={type === option.id}
            onPress={() => {
              setType(option.id);
              // Card spending counts as it is logged; savings and loans stay
              // out of the monthly plan.
              setIsCounted(option.id !== 'savings' && option.id !== 'loan');
            }}
          >
            {option.label}
          </Chip>
        ))}
      </View>
      <Text style={label}>
        <Trans>Name</Trans>
      </Text>
      <Input
        aria-label={t('Name')}
        maxLength={40}
        value={typedName ?? types.find(option => option.id === type)?.label}
        onChangeValue={setTypedName}
        style={field}
      />
      <Text style={label}>
        {isOwed ? (
          <Trans>How much do you owe?</Trans>
        ) : (
          <Trans>How much is in it now?</Trans>
        )}
      </Text>
      <Input
        aria-label={
          isOwed ? t('How much do you owe?') : t('How much is in it now?')
        }
        inputMode="decimal"
        placeholder="0"
        value={balance}
        onChangeValue={setBalance}
        style={field}
      />
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 13,
          margin: '18px 0',
        }}
      >
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: 700 }}>
            <Trans>Counts toward budget</Trans>
          </Text>
          <Text
            style={{ marginTop: 2, fontSize: 12.5, color: theme.pageTextLight }}
          >
            {isCounted
              ? t('Spending from it is part of your monthly plan.')
              : t('Kept separate: it never changes what is left to spend.')}
          </Text>
        </View>
        <Toggle
          id="add-account-counts"
          aria-label={t('Counts toward budget')}
          isOn={isCounted}
          onToggle={setIsCounted}
          style={{ transform: 'scale(1.5)', marginRight: 8 }}
        />
      </View>
      <Button
        variant="primary"
        className="fx-save"
        isDisabled={problem != null || createAccount.isPending}
        onPress={save}
        style={{
          width: '100%',
          minHeight: 54,
          borderRadius: 18,
          fontSize: 16.5,
          fontWeight: 800,
        }}
      >
        {problem ?? t('Save account')}
      </Button>
    </BottomSheet>
  );
}
