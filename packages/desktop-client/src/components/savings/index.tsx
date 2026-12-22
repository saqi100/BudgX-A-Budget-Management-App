import { useState } from 'react';
import type { FormEvent } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { Button } from '@actual-app/components/button';
import { Input } from '@actual-app/components/input';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import type { AccountEntity } from '@actual-app/core/types/models';

import { useCreateAccountMutation, useUpdateAccountMutation } from '#accounts';
import { BigAmount } from '#components/BigAmount';
import { SvgSprout } from '#components/common/SvgSprout';
import { loanKey, savingKey } from '#components/creditcards/keys';
import {
  card,
  daysUntil,
  Field,
  formatDate,
  moneyToText,
  nowMs,
  parseMoney,
  readJson,
  row,
  today,
  useImportCardTransactions,
} from '#components/creditcards/shared';
import {
  EmptyState,
  Pill,
  ProgressTrack,
  useBalances,
} from '#components/creditcards/ui';
import { SECTION_LABEL_STYLE } from '#components/mobile/budget/ExpenseGroupListItem';
import { SegmentedSwitch } from '#components/mobile/SegmentedSwitch';
import { CellValue } from '#components/spreadsheet/CellValue';
import { validateAccountName } from '#components/util/accountValidation';
import { useAccounts } from '#hooks/useAccounts';
import { useFormat } from '#hooks/useFormat';
import { useNavigate } from '#hooks/useNavigate';
import { useSheetValue } from '#hooks/useSheetValue';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { useSyncedPrefs } from '#hooks/useSyncedPrefs';
import { openAccountCloseModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';
import * as bindings from '#spreadsheet/bindings';

import { futureValue } from './fire';
import { FirePlanner } from './FirePlanner';
import { SAVING_TYPES, savingType } from './savingTypes';

// Stored in the budget file, so it syncs across devices.
export type SavingMeta = {
  type: string; // id from SAVING_TYPES
  institution?: string;
  monthly?: number | null; // cents added each month
  returnPercent?: number | null; // expected yearly return
  maturityDate?: string | null;
  goal?: number | null; // cents the user is saving toward, if any
  countForFire: boolean;
  linked?: boolean; // an existing account was linked, not created here
};

type Draft = { meta: SavingMeta; name: string; value: string; linkId: string };

function SavingForm({
  account,
  initial,
  onSave,
  onDone,
}: {
  account?: AccountEntity;
  initial: Draft;
  onSave: (d: {
    meta: SavingMeta;
    name: string;
    value: number;
    linkId: string;
  }) => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const { data: accounts = [] } = useAccounts();
  const [prefs] = useSyncedPrefs();
  const [type, setType] = useState(savingType(initial.meta.type).id);
  const [name, setName] = useState(initial.name);
  const [institution, setInstitution] = useState(
    initial.meta.institution ?? '',
  );
  const [value, setValue] = useState(initial.value);
  const [monthly, setMonthly] = useState(moneyToText(initial.meta.monthly));
  const [rate, setRate] = useState(
    initial.meta.returnPercent?.toString() ?? '',
  );
  const [maturity, setMaturity] = useState(initial.meta.maturityDate ?? '');
  const [goal, setGoal] = useState(moneyToText(initial.meta.goal));
  const [countForFire, setCountForFire] = useState(initial.meta.countForFire);
  const [linkId, setLinkId] = useState(initial.linkId);
  const [error, setError] = useState('');
  const isNew = !account;
  const kind = savingType(type);

  // Accounts that can be linked: open, and not already a saving.
  const linkable = accounts.filter(a => !a.closed && !prefs[savingKey(a.id)]);

  const pickType = (id: string) => {
    setType(id);
    const next = savingType(id);
    // Replace the rate unless the user typed their own.
    if (!rate || rate === String(savingType(type).defaultReturn)) {
      setRate(String(next.defaultReturn));
    }
    setCountForFire(next.countForFire);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!linkId) {
      const nameError = validateAccountName(name, account?.id ?? '', accounts);
      if (nameError) {
        return setError(nameError);
      }
    }
    const valueNum = parseMoney(value);
    const monthlyNum = parseMoney(monthly);
    const goalNum = parseMoney(goal);
    if (
      valueNum === undefined ||
      monthlyNum === undefined ||
      goalNum === undefined
    ) {
      return setError(t('Enter amounts as numbers, like 2500 or 150.50.'));
    }
    const rateNum = rate.trim() ? Number(rate) : null;
    if (rateNum != null && !(rateNum > -100 && rateNum < 100)) {
      return setError(t('Enter the expected return as a yearly %, like 4.5.'));
    }
    onSave({
      meta: {
        ...initial.meta,
        type,
        institution: institution.trim() || undefined,
        monthly: monthlyNum,
        returnPercent: rateNum,
        maturityDate: maturity || null,
        goal: goalNum || null,
        countForFire,
        linked: initial.meta.linked || Boolean(linkId),
      },
      name: name.trim(),
      value: valueNum ?? 0,
      linkId,
    });
  };

  return (
    <form onSubmit={submit}>
      <View style={card}>
        <View style={row}>
          {SAVING_TYPES.map(st => (
            <Button
              key={st.id}
              variant={type === st.id ? 'primary' : 'normal'}
              onPress={() => pickType(st.id)}
            >
              {t(st.label)}
            </Button>
          ))}
        </View>
        {isNew && (
          <Field label={t('Account')}>
            <select
              value={linkId}
              onChange={e => setLinkId(e.target.value)}
              style={{ padding: 6, maxWidth: 360 }}
            >
              <option value="">
                <Trans>Create a new account for it</Trans>
              </option>
              {linkable.map(a => (
                <option key={a.id} value={a.id}>
                  {t('Use my existing account: {{name}}', { name: a.name })}
                </option>
              ))}
            </select>
          </Field>
        )}
        <View style={row}>
          {!linkId && (
            <Field label={t('Nickname')}>
              <Input
                value={name}
                onChangeValue={setName}
                placeholder={t(kind.example)}
              />
            </Field>
          )}
          <Field label={t('Held with')}>
            <Input
              value={institution}
              onChangeValue={setInstitution}
              placeholder={t('Bank, broker or provider')}
            />
          </Field>
          {isNew && !linkId && (
            <Field label={t('Current value')}>
              <Input
                value={value}
                onChangeValue={setValue}
                inputMode="decimal"
              />
            </Field>
          )}
          <Field label={t(kind.monthlyLabel)}>
            <Input
              value={monthly}
              onChangeValue={setMonthly}
              inputMode="decimal"
              placeholder="0"
            />
          </Field>
          <Field label={t('Goal (optional)')}>
            <Input
              value={goal}
              onChangeValue={setGoal}
              inputMode="decimal"
              placeholder={t('Amount you are saving toward')}
            />
          </Field>
          <Field label={t('Expected return (% per year)')}>
            <Input value={rate} onChangeValue={setRate} inputMode="decimal" />
          </Field>
          {kind.hasMaturity && (
            <Field label={t('Maturity date')}>
              <Input type="date" value={maturity} onChangeValue={setMaturity} />
            </Field>
          )}
        </View>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            type="checkbox"
            checked={countForFire}
            onChange={e => setCountForFire(e.target.checked)}
          />
          <Trans>Count toward my FIRE number</Trans>
        </label>
        {error && <Text style={{ color: theme.errorText }}>{error}</Text>}
        <View style={row}>
          <Button type="submit" variant="primary">
            <Trans>Save</Trans>
          </Button>
          <Button onPress={onDone}>
            <Trans>Cancel</Trans>
          </Button>
        </View>
      </View>
    </form>
  );
}

function SavingItem({ account }: { account: AccountEntity }) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const format = useFormat();
  const importTx = useImportCardTransactions();
  const updateAccount = useUpdateAccountMutation();
  const [metaPref, setMetaPref] = useSyncedPref(savingKey(account.id));
  const balance = Number(
    useSheetValue<'account', 'balance'>(bindings.accountBalance(account.id)) ??
      0,
  );
  const meta = readJson<SavingMeta>(metaPref);
  const [editing, setEditing] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [newValue, setNewValue] = useState('');

  if (!meta) return null;
  const kind = savingType(meta.type);
  const rate = meta.returnPercent ?? kind.defaultReturn;
  const daysToMaturity = meta.maturityDate
    ? daysUntil(meta.maturityDate)
    : null;
  const atMaturity =
    meta.maturityDate && daysToMaturity != null && daysToMaturity > 0
      ? futureValue(balance, meta.monthly ?? 0, rate, daysToMaturity / 365)
      : null;

  const setValueTo = async (target: number) => {
    if (target !== balance) {
      await importTx(account.id, [
        {
          id: `saving-value-${account.id}-${nowMs()}`,
          date: today(),
          amount: target - balance,
          payee: 'Value update',
          notes: t('Value updated from the Savings page'),
          source: 'statement',
        },
      ]);
    }
  };

  const unlink = () => {
    setMetaPref('');
  };

  return (
    <View style={card}>
      <View style={{ ...row, justifyContent: 'space-between' }}>
        <View style={{ gap: 6 }}>
          <Text style={{ fontWeight: 650, fontSize: 16 }}>{account.name}</Text>
          <View style={{ ...row, gap: 6 }}>
            <Pill>{t(kind.label)}</Pill>
            {(meta.institution || !meta.countForFire) && (
              <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
                {[
                  meta.institution,
                  !meta.countForFire && t('not counted for FIRE'),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            )}
          </View>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
            <Trans>Value</Trans>
          </Text>
          <Text style={{ fontSize: 18, fontWeight: 650 }}>
            <CellValue<'account', 'balance'>
              binding={bindings.accountBalance(account.id)}
              type="financial"
            />
          </Text>
        </View>
      </View>
      {meta.goal != null && meta.goal > 0 && (
        <GoalProgress value={balance} goal={meta.goal} />
      )}
      <View style={row}>
        <Stat
          label={t(kind.monthlyLabel)}
          value={meta.monthly ? format(meta.monthly, 'financial') : '—'}
        />
        <Stat
          label={t('Expected return')}
          value={t('{{rate}}% a year', { rate })}
        />
        <Stat
          label={t('In 10 years')}
          value={format(
            futureValue(balance, meta.monthly ?? 0, rate, 10),
            'financial-no-decimals',
          )}
        />
        {meta.maturityDate && (
          <Stat
            label={t('Matures')}
            value={
              daysToMaturity != null && daysToMaturity <= 0
                ? t('{{date}} (matured)', {
                    date: formatDate(meta.maturityDate),
                  })
                : formatDate(meta.maturityDate)
            }
          />
        )}
        {atMaturity != null && (
          <Stat
            label={t('Value at maturity')}
            value={format(atMaturity, 'financial-no-decimals')}
          />
        )}
      </View>
      <View style={row}>
        <Button onPress={() => setUpdating(!updating)}>
          <Trans>Update value</Trans>
        </Button>
        <Button onPress={() => navigate(`/accounts/${account.id}`)}>
          <Trans>View transactions</Trans>
        </Button>
        <Button onPress={() => setEditing(!editing)}>
          <Trans>Edit</Trans>
        </Button>
        {meta.linked ? (
          <Button onPress={unlink}>
            <Trans>Remove from Savings</Trans>
          </Button>
        ) : (
          <Button
            onPress={() =>
              dispatch(openAccountCloseModal({ accountId: account.id }))
            }
          >
            <Trans>Remove</Trans>
          </Button>
        )}
      </View>
      {updating && (
        <form
          onSubmit={e => {
            e.preventDefault();
            const v = parseMoney(newValue);
            if (v == null) return;
            void setValueTo(v).then(() => {
              setUpdating(false);
              setNewValue('');
            });
          }}
        >
          <View style={row}>
            <Field label={t('Value today')}>
              <Input
                value={newValue}
                onChangeValue={setNewValue}
                inputMode="decimal"
              />
            </Field>
            <Button
              type="submit"
              variant="primary"
              isDisabled={parseMoney(newValue) == null}
            >
              <Trans>Save value</Trans>
            </Button>
            <Text style={{ color: theme.pageTextSubdued }}>
              <Trans>
                The change is recorded as a "Value update" transaction.
              </Trans>
            </Text>
          </View>
        </form>
      )}
      {editing && (
        <SavingForm
          account={account}
          initial={{ meta, name: account.name, value: '', linkId: '' }}
          onDone={() => setEditing(false)}
          onSave={({ meta: next, name }) => {
            setMetaPref(JSON.stringify(next));
            if (name && name !== account.name && !meta.linked) {
              updateAccount.mutate({ account: { ...account, name } });
            }
            setEditing(false);
          }}
        />
      )}
    </View>
  );
}

function GoalProgress({ value, goal }: { value: number; goal: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const percent = Math.max(0, Math.min(100, Math.round((value / goal) * 100)));
  return (
    <View style={{ gap: 6 }}>
      <View style={{ ...row, justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 12, fontWeight: 500 }}>
          {t('{{value}} of {{goal}}', {
            value: format(value, 'financial-no-decimals'),
            goal: format(goal, 'financial-no-decimals'),
          })}
        </Text>
        <Text style={{ fontSize: 13, fontWeight: 600 }}>
          {value >= goal ? t('Reached') : `${percent}%`}
        </Text>
      </View>
      <ProgressTrack percent={percent} label={t('Progress toward goal')} />
    </View>
  );
}

function Goals({
  savings,
  balances,
}: {
  savings: Array<{ account: AccountEntity; meta: SavingMeta }>;
  balances: Record<string, number>;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const withGoals = savings.filter(s => (s.meta.goal ?? 0) > 0);
  if (withGoals.length === 0) return null;
  const money = (amount: number) => format(amount, 'financial-no-decimals');
  return (
    <View>
      <View style={SECTION_LABEL_STYLE}>
        <Text>
          <Trans>Goals</Trans>
        </Text>
        <Text style={{ textTransform: 'none', letterSpacing: 0 }}>
          {t('{{count}} active', { count: withGoals.length })}
        </Text>
      </View>
      <View className="fx-list">
        {withGoals.map(({ account, meta }) => {
          const value = balances[account.id] ?? 0;
          const goal = meta.goal ?? 0;
          const percent = Math.max(
            0,
            Math.min(100, Math.round((value / goal) * 100)),
          );
          return (
            <View
              key={account.id}
              className="fx-list-row"
              style={{ padding: '12px 14px', gap: 6 }}
            >
              <View style={{ ...row, justifyContent: 'space-between' }}>
                <Text style={{ fontWeight: 500, fontSize: 15 }}>
                  {account.name}
                </Text>
                <Text style={{ fontWeight: 600, fontSize: 13 }}>
                  {value >= goal ? t('Reached') : `${percent}%`}
                </Text>
              </View>
              <View
                role="progressbar"
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={t('Progress toward {{name}}', {
                  name: account.name,
                })}
                className="fx-track fx-track-thin"
              >
                <div style={{ width: `${percent}%` }} />
              </View>
              <View style={{ ...row, justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 12, color: theme.pageTextSubdued }}>
                  {t('{{value}} of {{goal}}', {
                    value: money(value),
                    goal: money(goal),
                  })}
                </Text>
                {meta.monthly ? (
                  <Text style={{ fontSize: 12, color: theme.pageTextSubdued }}>
                    {t('{{amount}} / month', { amount: money(meta.monthly) })}
                  </Text>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Every saving as one row: name, kind and maturity or monthly amount, and
 * its value. Tapping a row opens its details and actions below it.
 */
function WhereItsKept({
  savings,
  balances,
  onAdd,
}: {
  savings: Array<{ account: AccountEntity; meta: SavingMeta }>;
  balances: Record<string, number>;
  onAdd: () => void;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const [openId, setOpenId] = useState<string | null>(null);
  const money = (amount: number) => format(amount, 'financial-no-decimals');
  return (
    <View>
      <View style={SECTION_LABEL_STYLE}>
        <Text>
          <Trans>Where it's kept</Trans>
        </Text>
        <Button
          variant="bare"
          onPress={onAdd}
          style={{
            padding: '2px 4px',
            fontSize: 12,
            fontWeight: 600,
            color: theme.pageText,
          }}
        >
          <Trans>+ Add</Trans>
        </Button>
      </View>
      <View className="fx-list">
        {savings.map(({ account, meta }) => {
          const kind = savingType(meta.type);
          const detail = meta.maturityDate
            ? t('Matures {{year}}', { year: meta.maturityDate.slice(0, 4) })
            : meta.monthly
              ? t('{{amount}} / month', { amount: money(meta.monthly) })
              : meta.institution || '';
          const isOpen = openId === account.id;
          return (
            <View key={account.id} className="fx-list-row">
              <Button
                variant="bare"
                aria-expanded={isOpen}
                onPress={() => setOpenId(isOpen ? null : account.id)}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '12px 14px',
                  borderRadius: 0,
                  textAlign: 'left',
                }}
              >
                <View style={{ minWidth: 0, gap: 2 }}>
                  <Text style={{ fontWeight: 500, fontSize: 15 }}>
                    {account.name}
                  </Text>
                  <Text style={{ fontSize: 12, color: theme.pageTextSubdued }}>
                    {[t(kind.label), detail].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <Text
                  style={{
                    fontWeight: 600,
                    fontSize: 15,
                    fontVariantNumeric: 'tabular-nums',
                    flexShrink: 0,
                  }}
                >
                  {money(balances[account.id] ?? 0)}
                </Text>
              </Button>
              {isOpen && (
                <View style={{ padding: '0 10px 10px' }}>
                  <SavingItem account={account} />
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** "₹12.65 lakh" or "₹1.20 Cr" for amounts written in rupees. */
function shortIndianAmount(cents: number, symbol: string) {
  const rupees = Math.abs(cents) / 100;
  const sign = cents < 0 ? '-' : '';
  if (rupees >= 1e7) return `${sign}${symbol}${(rupees / 1e7).toFixed(2)} Cr`;
  if (rupees >= 1e5) {
    return `${sign}${symbol}${(rupees / 1e5).toFixed(2)} lakh`;
  }
  return null;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2, minWidth: 110 }}>
      <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
        {label}
      </Text>
      <Text style={{ fontWeight: 600 }}>{value}</Text>
    </View>
  );
}

function Summary({
  savings,
  balances,
}: {
  savings: Array<{ account: AccountEntity; meta: SavingMeta }>;
  balances: Record<string, number>;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const total = savings.reduce(
    (sum, s) => sum + (balances[s.account.id] ?? 0),
    0,
  );
  const monthly = savings.reduce((sum, s) => sum + (s.meta.monthly ?? 0), 0);
  const short =
    format.currency.code === 'INR'
      ? shortIndianAmount(total, format.currency.symbol)
      : null;
  const caption = [
    short,
    monthly > 0 &&
      t('+{{amount}} a month', {
        amount: format(monthly, 'financial-no-decimals'),
      }),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View
      className="fx-stat fx-stat-accent"
      style={{ padding: 20, gap: 6, borderRadius: 16 }}
    >
      <Text className="fx-stat-label" style={{ fontSize: 13 }}>
        <Trans>Total saved</Trans>
      </Text>
      <BigAmount
        value={total}
        size={38}
        style={{ color: theme.accentContrast }}
      />
      {caption && (
        <Text className="fx-stat-label" style={{ fontSize: 12 }}>
          {caption}
        </Text>
      )}
    </View>
  );
}

export function Savings() {
  const { t } = useTranslation();
  const { data: accounts = [] } = useAccounts();
  const [prefs, savePrefs] = useSyncedPrefs();
  const createAccount = useCreateAccountMutation();
  const [adding, setAdding] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get('view') === 'fire' ? 'fire' : 'savings';
  const loans = accounts.filter(a => !a.closed && prefs[loanKey(a.id)]);

  const savings = accounts
    .filter(a => !a.closed && prefs[savingKey(a.id)])
    .map(account => ({
      account,
      meta: readJson<SavingMeta>(prefs[savingKey(account.id)]) as SavingMeta,
    }))
    .filter(s => s.meta);
  const { balances, readers } = useBalances([
    ...savings.map(s => s.account.id),
    ...loans.map(a => a.id),
  ]);

  return (
    <View
      data-testid="savings-view"
      style={{ flexShrink: 0, gap: spacing.lg, paddingBottom: spacing.xl }}
    >
      <SegmentedSwitch
        aria-label={t('Show')}
        options={[
          { id: 'savings', label: t('Savings') },
          { id: 'fire', label: t('FIRE calculator') },
        ]}
        value={view}
        onChange={next =>
          setSearchParams(next === 'fire' ? { view: 'fire' } : {}, {
            replace: true,
          })
        }
      />
      {readers}
      {view === 'fire' ? (
        <FirePlanner
          savings={savings}
          balances={balances}
          loanTotal={loans.reduce(
            (sum, a) => sum + Math.min(0, balances[a.id] ?? 0),
            0,
          )}
        />
      ) : (
        <>
          {savings.length === 0 && (
            <View style={row}>
              <Button variant="primary" onPress={() => setAdding(true)}>
                <Trans>+ Add saving</Trans>
              </Button>
            </View>
          )}
          {adding && (
            <SavingForm
              initial={{
                meta: {
                  type: 'savings-account',
                  countForFire: true,
                  returnPercent: savingType('savings-account').defaultReturn,
                },
                name: '',
                value: '',
                linkId: '',
              }}
              onDone={() => setAdding(false)}
              onSave={({ meta, name, value, linkId }) => {
                if (linkId) {
                  savePrefs({ [savingKey(linkId)]: JSON.stringify(meta) });
                  setAdding(false);
                  return;
                }
                createAccount.mutate(
                  { name, balance: value / 100, offBudget: true },
                  {
                    onSuccess: id => {
                      savePrefs({ [savingKey(id)]: JSON.stringify(meta) });
                      setAdding(false);
                    },
                  },
                );
              }}
            />
          )}
          {savings.length === 0 && !adding && (
            <EmptyState Icon={SvgSprout} title={t('No savings yet')}>
              <Trans>
                Add savings accounts, deposits, retirement accounts and
                investments to see what they are worth and when you could stop
                working.
              </Trans>
            </EmptyState>
          )}
          {savings.length > 0 && (
            <Summary savings={savings} balances={balances} />
          )}
          <Goals savings={savings} balances={balances} />
          {savings.length > 0 && (
            <WhereItsKept
              savings={savings}
              balances={balances}
              onAdd={() => setAdding(true)}
            />
          )}
        </>
      )}
    </View>
  );
}
