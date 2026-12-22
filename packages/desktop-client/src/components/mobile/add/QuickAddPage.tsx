import { useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Input } from '@actual-app/components/input';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { send } from '@actual-app/core/platform/client/connection';
import * as monthUtils from '@actual-app/core/shared/months';
import { amountToInteger } from '@actual-app/core/shared/util';
import { v4 as uuidv4 } from 'uuid';

import { FinancialText } from '#components/FinancialText';
import { categoryLook } from '#components/mobile/categoryLook';
import { LineIcon } from '#components/mobile/LineIcon';
import { SegmentedSwitch } from '#components/mobile/SegmentedSwitch';
import { MobilePageHeader, Page } from '#components/Page';
import { useAccounts } from '#hooks/useAccounts';
import { useCategories } from '#hooks/useCategories';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { useLocalPref } from '#hooks/useLocalPref';
import { useNavigate } from '#hooks/useNavigate';
import { usePayees } from '#hooks/usePayees';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { useUndo } from '#hooks/useUndo';
import { afterExit } from '#style/motion';
import { markAdded } from '#style/rowMotion';

import { Chip } from './Chip';
import { Keypad } from './Keypad';

type Kind = 'out' | 'in' | 'transfer';

const sectionLabel = {
  fontSize: 13,
  fontWeight: 700,
  color: theme.pageTextLight,
  margin: '10px 0 0',
};

const chipRow: CSSProperties = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  flexShrink: 0,
  gap: 7,
  margin: '8px 0 2px',
};

/** Add money in or out in a few taps: amount first, then category. */
export function QuickAddPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const format = useFormat();
  const locale = useLocale();
  const { showUndoNotification } = useUndo();
  const [learnCategories = 'true'] = useSyncedPref('learn-categories');
  const { data: accounts = [] } = useAccounts();
  const { data: { list: categories } = { list: [] } } = useCategories();
  const { data: payees = [] } = usePayees();
  const [lastAccount, setLastAccount] = useLocalPref('quickAdd.lastAccount');

  const openAccounts = accounts.filter(a => !a.closed);
  const defaultAccount =
    openAccounts.find(a => a.id === lastAccount) ??
    openAccounts.find(a => !a.offbudget) ??
    openAccounts[0];

  const [kind, setKind] = useState<Kind>('out');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [toAccountId, setToAccountId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(monthUtils.currentDay);
  const [isChoosingAccount, setIsChoosingAccount] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const hasSavedRef = useRef(false);
  const [isSaving, setIsSaving] = useState(false);

  const account = accountId ?? defaultAccount?.id ?? null;
  const cents = amountToInteger(Number(amount || 0));
  const shownCategories = categories.filter(
    c => !c.hidden && Boolean(c.is_income) === (kind === 'in'),
  );
  const isTransfer = kind === 'transfer';
  const problem =
    cents <= 0
      ? t('Enter an amount')
      : account == null
        ? t('Add an account first, in More')
        : isTransfer
          ? toAccountId == null || toAccountId === account
            ? t('Pick the account it goes to')
            : null
          : categoryId == null
            ? t('Pick a category')
            : null;
  const today = monthUtils.currentDay();
  const close = () => {
    setIsLeaving(true);
    afterExit(() => void navigate(-1));
  };

  const onSave = async () => {
    if (problem != null || !account || hasSavedRef.current) return;
    hasSavedRef.current = true;
    setIsSaving(true);
    let payee: string | null = null;
    if (isTransfer) {
      payee = payees.find(p => p.transfer_acct === toAccountId)?.id ?? null;
    } else if (name.trim()) {
      const existing = payees.find(
        p =>
          !p.transfer_acct &&
          p.name.toLowerCase() === name.trim().toLowerCase(),
      );
      payee =
        existing?.id ?? (await send('payee-create', { name: name.trim() }));
    }
    const id = uuidv4();
    markAdded(id);
    await send('transactions-batch-update', {
      added: [
        {
          id,
          account,
          date,
          amount: kind === 'in' ? cents : -cents,
          payee: payee ?? undefined,
          category: isTransfer ? undefined : (categoryId ?? undefined),
          notes: note.trim() || undefined,
        },
      ],
      learnCategories: String(learnCategories) === 'true',
    });
    setLastAccount(account);
    const what = isTransfer
      ? t('Transfer')
      : (categories.find(c => c.id === categoryId)?.name ?? '');
    showUndoNotification({
      message: t('Added {{amount}} · {{what}}', {
        amount: format(
          cents,
          amount.includes('.') ? 'financial' : 'financial-no-decimals',
        ),
        what,
      }),
    });
    close();
  };

  const pill = {
    ...styles.noTapHighlight,
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    minHeight: 44,
    padding: '0 14px',
    border: 0,
    borderRadius: 22,
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 700,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    color: theme.pageText,
    backgroundColor: theme.pillBackgroundLight,
  } satisfies CSSProperties;

  return (
    <Page
      header={
        <MobilePageHeader
          title=""
          style={{ height: 'calc(24px + env(safe-area-inset-top))' }}
        />
      }
      padding={0}
    >
      <div
        aria-hidden
        className="fx-fade-in"
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          backgroundColor: theme.overlayBackground,
        }}
      />
      <View
        data-testid="quick-add"
        className={`fx-stagger ${isLeaving ? 'fx-sheet-down' : 'fx-sheet-up'}`}
        style={{
          position: 'relative',
          flex: 1,
          minHeight: 0,
          padding: '10px 22px calc(16px + env(safe-area-inset-bottom))',
          borderRadius: '28px 28px 0 0',
          borderTop: `1px solid ${theme.tableBorder}`,
          backgroundColor: theme.mobilePageBackground,
          boxShadow: `0 -16px 40px color-mix(in srgb, ${theme.cardShadow} 18%, transparent)`,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            minHeight: 44,
          }}
        >
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>
            <Trans>Add money</Trans>
          </h1>
          <Button
            variant="bare"
            aria-label={t('Close')}
            onPress={close}
            style={{
              width: 44,
              height: 44,
              marginRight: -10,
              padding: 0,
              borderRadius: 22,
              color: theme.pageTextLight,
            }}
          >
            <LineIcon>
              <path d="M6 6l12 12M18 6 6 18" />
            </LineIcon>
          </Button>
        </View>
        <SegmentedSwitch
          aria-label={t('Type')}
          value={kind}
          onChange={next => {
            setKind(next);
            setCategoryId(null);
          }}
          options={[
            { id: 'out', label: t('Money out') },
            { id: 'in', label: t('Money in') },
            { id: 'transfer', label: t('Transfer') },
          ]}
        />

        <FinancialText
          key={amount}
          className="fx-select"
          data-testid="quick-add-amount"
          style={{
            flexShrink: 0,
            padding: '10px 0 2px',
            fontSize: 44,
            fontWeight: 800,
            letterSpacing: '-0.02em',
            textAlign: 'center',
            color: cents === 0 ? theme.pageTextSubdued : theme.pageText,
          }}
        >
          {amount.includes('.')
            ? format.currency.symbol + format.forEdit(cents)
            : format(cents, 'financial-no-decimals')}
        </FinancialText>

        <View style={{ flex: '1 1 0', minHeight: 100, overflowY: 'auto' }}>
          {isTransfer && (
            <Text style={sectionLabel}>
              <Trans>To account</Trans>
            </Text>
          )}
          <View style={chipRow}>
            {isTransfer
              ? openAccounts
                  .filter(a => a.id !== account)
                  .map(a => (
                    <Chip
                      key={a.id}
                      isSelected={toAccountId === a.id}
                      onPress={() => setToAccountId(a.id)}
                    >
                      {a.name}
                    </Chip>
                  ))
              : shownCategories.map(c => {
                  const look = categoryLook(c.name, kind === 'in');
                  return (
                    <Chip
                      key={c.id}
                      isSelected={categoryId === c.id}
                      onPress={() => setCategoryId(c.id)}
                      icon={
                        <span style={{ display: 'flex', color: look.color }}>
                          <LineIcon size={17}>{look.icon}</LineIcon>
                        </span>
                      }
                    >
                      {c.name}
                    </Chip>
                  );
                })}
          </View>
          {isChoosingAccount && (
            <>
              <Text style={sectionLabel}>
                {isTransfer ? (
                  <Trans>From account</Trans>
                ) : (
                  <Trans>Account</Trans>
                )}
              </Text>
              <View style={chipRow}>
                {openAccounts.map(a => (
                  <Chip
                    key={a.id}
                    isSelected={account === a.id}
                    onPress={() => {
                      setAccountId(a.id);
                      setIsChoosingAccount(false);
                    }}
                  >
                    {a.name}
                  </Chip>
                ))}
              </View>
            </>
          )}
        </View>

        <Input
          aria-label={isTransfer ? t('Note') : t('What was it for?')}
          value={isTransfer ? note : name}
          onChangeValue={isTransfer ? setNote : setName}
          placeholder={
            isTransfer
              ? t('Note (optional)')
              : kind === 'in'
                ? t('What was it for? e.g. Salary (optional)')
                : t('What was it for? e.g. Swiggy (optional)')
          }
          style={{
            flexShrink: 0,
            height: 46,
            marginTop: 10,
            padding: '0 16px',
            borderRadius: 14,
            fontSize: 16,
          }}
        />
        <View
          style={{
            flexDirection: 'row',
            flexShrink: 0,
            gap: 8,
            marginTop: 10,
            overflowX: 'auto',
            scrollbarWidth: 'none',
          }}
        >
          <label style={{ ...pill, flexShrink: 0 }}>
            {date === today
              ? t('Today')
              : monthUtils.format(date, 'd MMM', locale)}
            <input
              type="date"
              aria-label={t('Date')}
              value={date}
              max={today}
              onChange={e => setDate(e.target.value || today)}
              onClick={e => e.currentTarget.showPicker?.()}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                opacity: 0,
                cursor: 'pointer',
              }}
            />
          </label>
          <button
            type="button"
            aria-expanded={isChoosingAccount}
            onClick={() => setIsChoosingAccount(!isChoosingAccount)}
            style={{ ...pill, flexShrink: 0 }}
          >
            {openAccounts.find(a => a.id === account)?.name ?? t('Account')} ▾
          </button>
          <button
            type="button"
            onClick={() => navigate('/transactions/new')}
            style={{ ...pill, flexShrink: 0 }}
          >
            <Trans>More details</Trans>
          </button>
        </View>
        <View style={{ flexShrink: 0, margin: '6px 0 2px' }}>
          <Keypad value={amount} onChange={setAmount} />
        </View>
        <Button
          variant="primary"
          className="fx-save"
          isDisabled={problem != null || isSaving}
          onPress={onSave}
          style={{
            flexShrink: 0,
            height: 54,
            marginTop: 6,
            borderRadius: 18,
            fontSize: 16.5,
            fontWeight: 800,
          }}
        >
          {problem ?? t('Save')}
        </Button>
      </View>
    </Page>
  );
}
