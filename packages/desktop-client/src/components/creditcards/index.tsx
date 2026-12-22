import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgCreditCard } from '@actual-app/components/icons/v1';
import { Input } from '@actual-app/components/input';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import { send } from '@actual-app/core/platform/client/connection';
import { q } from '@actual-app/core/shared/query';
import type { AccountEntity } from '@actual-app/core/types/models';
import { useQueryClient } from '@tanstack/react-query';

import { useCreateAccountMutation, useUpdateAccountMutation } from '#accounts';
import {
  StatementPasswordForm,
  useCcSyncAvailable,
  useStatementUpload,
} from '#components/banksync/StatementUpload';
import { CellValue } from '#components/spreadsheet/CellValue';
import { validateAccountName } from '#components/util/accountValidation';
import { useAccounts } from '#hooks/useAccounts';
import { useFormat } from '#hooks/useFormat';
import { useNavigate } from '#hooks/useNavigate';
import { useSheetValue } from '#hooks/useSheetValue';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { useSyncedPrefs } from '#hooks/useSyncedPrefs';
import { openAccountCloseModal } from '#modals/modalsSlice';
import { addNotification } from '#notifications/notificationsSlice';
import { aqlQuery } from '#queries/aqlQuery';
import { useDispatch } from '#redux';
import * as bindings from '#spreadsheet/bindings';

import { ccApi, CcApiError } from './ccApi';
import type { CcFoundCard, CcStatus, CcTransaction } from './ccApi';
import { ccKey } from './keys';
import {
  card,
  convertCardPayments,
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
} from './shared';
import { EmptyState, ItemGrid, StatGrid, StatTile, useBalances } from './ui';

// Stored in the budget file, so it syncs across devices.
export type CreditCardMeta = {
  issuer: string; // the bank that issued the card
  cardName?: string;
  last4: string;
  limit?: number | null; // cents
  trackFrom: string; // only transactions on/after this date are imported
  gmailSync: boolean;
  lastSynced?: number;
  /** Bank account the bill is paid from; payments become transfers. */
  payFrom?: string;
};

function useNotify() {
  const dispatch = useDispatch();
  return (type: 'message' | 'error', message: string) =>
    dispatch(addNotification({ notification: { type, message } }));
}

function errorText(err: unknown, fallback: string) {
  return err instanceof CcApiError ? err.message : fallback;
}

function matchFound(found: CcFoundCard[], meta: CreditCardMeta | null) {
  return meta
    ? found.find(
        f =>
          f.last4 === meta.last4 &&
          f.issuer.toUpperCase() === meta.issuer.toUpperCase(),
      )
    : undefined;
}

// ---------------------------------------------------------------------------

function CardForm({
  account,
  meta,
  suggestion,
  canSync,
  issuers = [],
  onSave,
  onDone,
}: {
  account?: AccountEntity;
  meta?: CreditCardMeta | null;
  suggestion?: CcFoundCard | null;
  /** Whether the email sync service answers. */
  canSync: boolean;
  /** Issuer names seen in email, offered as suggestions. */
  issuers?: string[];
  onSave: (meta: CreditCardMeta, name: string, outstanding: number) => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const { data: accounts = [] } = useAccounts();
  const [name, setName] = useState(
    account?.name ??
      (suggestion
        ? `${suggestion.cardName ?? suggestion.issuer} ••${suggestion.last4}`
        : ''),
  );
  const [issuer, setIssuer] = useState(
    meta?.issuer ?? suggestion?.issuer ?? '',
  );
  const [cardName, setCardName] = useState(
    meta?.cardName ?? suggestion?.cardName ?? '',
  );
  const [last4, setLast4] = useState(meta?.last4 ?? suggestion?.last4 ?? '');
  const [limit, setLimit] = useState(moneyToText(meta?.limit));
  const [outstanding, setOutstanding] = useState('');
  const [trackFrom, setTrackFrom] = useState(meta?.trackFrom ?? today());
  const [gmailSync, setGmailSync] = useState(
    meta?.gmailSync ?? (canSync || Boolean(suggestion)),
  );
  const [payFrom, setPayFrom] = useState(meta?.payFrom ?? '');
  const [prefs] = useSyncedPrefs();
  // Bank accounts a bill can be paid from: open, on budget, not a card.
  const banks = accounts.filter(
    a =>
      !a.closed && !a.offbudget && a.id !== account?.id && !prefs[ccKey(a.id)],
  );
  const [error, setError] = useState('');
  const isNew = !account;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const nameError = validateAccountName(name, account?.id ?? '', accounts);
    if (nameError) return setError(nameError);
    if (!/^\d{4}$/.test(last4)) {
      return setError(t('Enter the last 4 digits of the card.'));
    }
    if (gmailSync && !issuer.trim()) {
      return setError(
        t('Enter the card issuer. Email sync uses it to find the card.'),
      );
    }
    const limitValue = parseMoney(limit);
    const outstandingValue = parseMoney(outstanding);
    if (limitValue === undefined || outstandingValue === undefined) {
      return setError(t('Enter amounts as numbers, like 2500 or 1,250.50.'));
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trackFrom)) {
      return setError(t('Pick a start date.'));
    }
    onSave(
      {
        ...meta,
        issuer: issuer.trim(),
        cardName: cardName.trim() || undefined,
        last4,
        limit: limitValue,
        trackFrom,
        gmailSync,
        payFrom: payFrom || undefined,
      },
      name.trim(),
      outstandingValue ?? 0,
    );
  };

  return (
    <form onSubmit={submit}>
      <View style={card}>
        <View style={row}>
          <Field label={t('Nickname')}>
            <Input value={name} onChangeValue={setName} />
          </Field>
          <Field label={t('Issuer')}>
            <Input
              value={issuer}
              onChangeValue={setIssuer}
              placeholder={t('e.g. Chase, Amex, HSBC')}
              list={issuers.length > 0 ? 'cc-issuers' : undefined}
            />
            {issuers.length > 0 && (
              <datalist id="cc-issuers">
                {issuers.map(i => (
                  <option key={i} value={i} />
                ))}
              </datalist>
            )}
          </Field>
          <Field label={t('Card name (optional)')}>
            <Input
              value={cardName}
              onChangeValue={setCardName}
              placeholder={t('e.g. Rewards card')}
            />
          </Field>
          <Field label={t('Last 4 digits')}>
            <Input value={last4} onChangeValue={setLast4} inputMode="numeric" />
          </Field>
          <Field label={t('Credit limit (optional)')}>
            <Input value={limit} onChangeValue={setLimit} inputMode="decimal" />
          </Field>
        </View>
        {isNew && (
          <View style={row}>
            <Field label={t('Start tracking from')}>
              <Input
                type="date"
                value={trackFrom}
                onChangeValue={setTrackFrom}
              />
            </Field>
            <Field label={t('Amount owed on that date')}>
              <Input
                value={outstanding}
                onChangeValue={setOutstanding}
                inputMode="decimal"
                placeholder="0"
              />
            </Field>
          </View>
        )}
        <View style={row}>
          <Field label={t('Pay this card from')}>
            <select
              value={payFrom}
              onChange={e => setPayFrom(e.target.value)}
              style={{
                padding: '6px 8px',
                borderRadius: 6,
                border: `1px solid ${theme.formInputBorder}`,
                backgroundColor: theme.formInputBackground,
                color: theme.formInputText,
                minWidth: 220,
              }}
            >
              <option value="">
                {t('Not set (payments count as income)')}
              </option>
              {banks.map(bank => (
                <option key={bank.id} value={bank.id}>
                  {bank.name}
                </option>
              ))}
            </select>
          </Field>
          <Text style={{ color: theme.pageTextSubdued, maxWidth: 420 }}>
            <Trans>
              Bill payments become transfers from this account, so reports don't
              count them as income.
            </Trans>
          </Text>
        </View>
        {(canSync || meta?.gmailSync) && (
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={gmailSync}
              onChange={e => setGmailSync(e.target.checked)}
            />
            <Trans>Sync from Gmail (alerts and statement PDFs)</Trans>
          </label>
        )}
        {isNew && (
          <Text style={{ color: theme.pageTextSubdued }}>
            <Trans>
              Only purchases from the start date onward are imported, so the
              amount owed on that date is not counted twice.
            </Trans>
          </Text>
        )}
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

// ---------------------------------------------------------------------------

function StatementLine({ found }: { found: CcFoundCard | undefined }) {
  const { t } = useTranslation();
  const format = useFormat();
  const s = found?.latestStatement;
  if (!s?.statementDate) return null;
  const due = s.dueDate ? daysUntil(s.dueDate) : null;
  const unpaid = (s.totalDue ?? 0) > 0;
  const color =
    unpaid && due != null && due <= 3 && due >= 0
      ? theme.errorText
      : unpaid && due != null && due <= 7 && due >= 0
        ? theme.warningText
        : theme.pageTextSubdued;
  return (
    <Text style={{ color }}>
      {[
        t('{{date}} statement', { date: formatDate(s.statementDate) }),
        s.totalDue != null &&
          t('{{amount}} due', { amount: format(s.totalDue, 'financial') }),
        s.dueDate && t('by {{date}}', { date: formatDate(s.dueDate) }),
        s.minDue != null &&
          t('(minimum {{amount}})', { amount: format(s.minDue, 'financial') }),
      ]
        .filter(Boolean)
        .join(' ')}
      {unpaid &&
        due != null &&
        due >= 0 &&
        ` · ${t('{{count}} days left', { count: due })}`}
    </Text>
  );
}

function CardItem({
  account,
  found,
  canSync,
  onSync,
}: {
  account: AccountEntity;
  found: CcFoundCard | undefined;
  canSync: boolean;
  onSync: (account: AccountEntity, meta: CreditCardMeta) => Promise<void>;
}) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const notify = useNotify();
  const format = useFormat();
  const importCard = useImportCardTransactions();
  const queryClient = useQueryClient();
  const updateAccount = useUpdateAccountMutation();
  const [metaPref, setMetaPref] = useSyncedPref(ccKey(account.id));
  const meta = readJson<CreditCardMeta>(metaPref);
  const balance = Number(
    useSheetValue<'account', 'balance'>(bindings.accountBalance(account.id)) ??
      0,
  );
  const [settingDue, setSettingDue] = useState(false);
  const [dueText, setDueText] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  // A card statement PDF that needs a password before it can be read.
  const [pdf, setPdf] = useState<File | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const canReadPdf = useCcSyncAvailable();
  const statement = useStatementUpload(account.id, didChange => {
    if (didChange && meta) {
      setMetaPref(JSON.stringify({ ...meta, lastSynced: nowMs() }));
    }
  });

  if (!meta) return null;
  const limit = meta.limit;

  const markSynced = () =>
    setMetaPref(JSON.stringify({ ...meta, lastSynced: nowMs() }));

  // Makes the card owe exactly `due` (cents, positive). The card's opening
  // balance is changed in place and earlier corrections are folded into it,
  // so reports don't show the fix as income or spending.
  const setDue = async (due: number) => {
    const change = -due - balance;
    setBusy(true);
    try {
      const { data } = (await aqlQuery(
        q('transactions')
          .filter({
            account: account.id,
            $or: [
              { starting_balance_flag: true },
              { imported_id: { $like: 'ccsync-cc-due-%' } },
            ],
          })
          .select(['id', 'amount', 'starting_balance_flag']),
      )) as {
        data: Array<{
          id: string;
          amount: number;
          starting_balance_flag: boolean;
        }>;
      };
      const opening = data.find(tx => tx.starting_balance_flag);
      const corrections = data.filter(tx => !tx.starting_balance_flag);
      const folded = corrections.reduce((sum, tx) => sum + tx.amount, 0);

      const total = folded + change;
      if (opening) {
        await send('transactions-batch-update', {
          updated: [{ id: opening.id, amount: opening.amount + total }],
          deleted: corrections.map(tx => ({ id: tx.id })),
        });
      } else {
        if (corrections.length > 0) {
          await send('transactions-batch-update', {
            deleted: corrections.map(tx => ({ id: tx.id })),
          });
        }
        if (total !== 0) {
          // No opening balance to adjust: add one.
          const id = `cc-due-${account.id}-${nowMs()}`;
          await importCard(account.id, [
            {
              id,
              date: meta.trackFrom || today(),
              amount: total,
              payee: 'Starting Balance',
              notes: t('Amount due set on the Credit Cards page'),
              source: 'statement',
            },
          ]);
          const [{ data: added }, { data: categories }] = (await Promise.all([
            aqlQuery(
              q('transactions')
                .filter({ imported_id: `ccsync-${id}` })
                .select(['id']),
            ),
            aqlQuery(
              q('categories')
                .filter({ name: 'Starting Balances', is_income: true })
                .select(['id']),
            ),
          ])) as Array<{ data: Array<{ id: string }> }>;
          if (added[0]) {
            await send('transactions-batch-update', {
              updated: [
                {
                  id: added[0].id,
                  starting_balance_flag: true,
                  ...(categories[0] && { category: categories[0].id }),
                },
              ],
            });
          }
        }
      }
      await queryClient.invalidateQueries();
      setSettingDue(false);
      notify(
        'message',
        t('Amount due is now {{amount}}.', {
          amount: format(due, 'financial'),
        }),
      );
    } finally {
      setBusy(false);
    }
  };

  const importPdf = async (file: File, password?: string) => {
    setBusy(true);
    try {
      const res = await ccApi.uploadStatement(file, password);
      if (res.last4 !== meta.last4) {
        notify(
          'error',
          t('That statement is for a card ending {{last4}}, not this card.', {
            last4: res.last4,
          }),
        );
        return;
      }
      const txs = res.transactions.filter(x => x.date >= meta.trackFrom);
      const { added } = await importCard(account.id, txs);
      markSynced();
      setPdf(null);
      notify(
        'message',
        t('Statement read: {{count}} new transactions.', { count: added }),
      );
    } catch (err) {
      if (err instanceof CcApiError && err.code === 'password') {
        setPdf(file);
        notify(
          'error',
          password
            ? t('That password did not open the file. Try again.')
            : t('This file is locked. Enter its password below.'),
        );
      } else {
        notify('error', errorText(err, t('Could not read that statement.')));
      }
    } finally {
      setBusy(false);
    }
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    // Card statement PDFs are read by cc-sync's card parser; everything else
    // goes through the import screen.
    if (ext === 'pdf' && canReadPdf) return importPdf(file);
    return statement.upload(file);
  };

  const sync = async () => {
    setBusy(true);
    try {
      await onSync(account, meta);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={card}>
      <View style={{ ...row, justifyContent: 'space-between' }}>
        <View style={{ gap: 4 }}>
          <Text style={{ fontWeight: 600, fontSize: 15 }}>{account.name}</Text>
          <Text style={{ color: theme.pageTextSubdued }}>
            {[meta.issuer, meta.cardName, `••${meta.last4}`]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          <StatementLine found={found} />
          {limit ? (
            <CellValue<'account', 'balance'>
              binding={bindings.accountBalance(account.id)}
              type="financial"
            >
              {({ value }) => (
                <Text style={{ color: theme.pageTextSubdued }}>
                  {t('{{used}} used of {{limit}} limit', {
                    used: `${Math.max(0, Math.round((-Number(value) / limit) * 100))}%`,
                    limit: format(limit, 'financial-no-decimals'),
                  })}
                </Text>
              )}
            </CellValue>
          ) : null}
          <Text style={{ color: theme.pageTextSubdued }}>
            {meta.gmailSync && canSync ? t('Gmail sync') : t('Manual')}
            {' · '}
            {meta.lastSynced
              ? t('Last synced {{date}}', {
                  date: new Date(meta.lastSynced).toLocaleString(),
                })
              : t('Never synced')}
            {found &&
              found.pendingForeign > 0 &&
              ` · ${t('{{count}} foreign purchases wait for the statement', { count: found.pendingForeign })}`}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
            {balance > 0 ? t('Credit balance') : t('Amount due')}
          </Text>
          <Text
            style={{
              fontSize: 18,
              fontWeight: 650,
              color: balance > 0 ? theme.noticeTextLight : undefined,
            }}
          >
            {format(Math.abs(balance), 'financial')}
          </Text>
        </View>
      </View>
      {balance > 0 && (
        <View
          style={{
            ...row,
            justifyContent: 'space-between',
            padding: '10px 12px',
            borderRadius: 12,
            backgroundColor: theme.warningBackground,
            color: theme.warningText,
          }}
        >
          <Text style={{ flex: 1, minWidth: 220 }}>
            {t(
              'Payments are {{amount}} more than the purchases tracked so far. This usually means the bill you paid was run up before tracking started. Set the amount due to what your bank shows now (0 if the bill is fully paid).',
              { amount: format(balance, 'financial') },
            )}
          </Text>
          <Button
            onPress={() => {
              setDueText('0');
              setSettingDue(true);
            }}
            isDisabled={busy}
          >
            <Trans>Set amount due</Trans>
          </Button>
        </View>
      )}
      <View style={row}>
        {meta.gmailSync && canSync && (
          <Button onPress={sync} isDisabled={busy}>
            <Trans>Sync from Gmail</Trans>
          </Button>
        )}
        <Button onPress={() => fileInput.current?.click()} isDisabled={busy}>
          <Trans>Upload statement</Trans>
        </Button>
        <input
          ref={fileInput}
          type="file"
          hidden
          accept={statement.accept}
          onChange={onFile}
        />
        <Button onPress={() => navigate(`/accounts/${account.id}`)}>
          <Trans>View transactions</Trans>
        </Button>
        <Button
          onPress={() => {
            setDueText(moneyToText(Math.max(0, -balance)));
            setSettingDue(!settingDue);
          }}
        >
          <Trans>Set amount due</Trans>
        </Button>
        <Button onPress={() => setEditing(!editing)}>
          <Trans>Edit</Trans>
        </Button>
        <Button
          onPress={() =>
            dispatch(openAccountCloseModal({ accountId: account.id }))
          }
        >
          <Trans>Remove</Trans>
        </Button>
      </View>
      {settingDue && (
        <form
          onSubmit={e => {
            e.preventDefault();
            const due = parseMoney(dueText);
            if (due != null) void setDue(due);
          }}
        >
          <View style={row}>
            <Field label={t('Amount due now (as on your bill)')}>
              <Input
                value={dueText}
                onChangeValue={setDueText}
                inputMode="decimal"
                placeholder="0"
              />
            </Field>
            <Button
              type="submit"
              variant="primary"
              isDisabled={busy || parseMoney(dueText) == null}
            >
              <Trans>Save</Trans>
            </Button>
            <Text style={{ color: theme.pageTextSubdued, maxWidth: 420 }}>
              <Trans>
                Enter the bill as a positive amount. The card's Starting Balance
                transaction is adjusted to match, so the change is not counted
                as income or spending.
              </Trans>
            </Text>
          </View>
        </form>
      )}
      {(pdf ?? statement.locked) && (
        <StatementPasswordForm
          // A new file starts with an empty password field.
          key={(pdf ?? statement.locked)?.name}
          file={(pdf ?? statement.locked) as File}
          busy={busy || statement.busy}
          onOpen={password => {
            if (pdf) {
              void importPdf(pdf, password);
            } else if (statement.locked) {
              void statement.upload(statement.locked, password);
            }
          }}
          onCancel={() => {
            setPdf(null);
            statement.cancel();
          }}
        />
      )}
      {editing && (
        <CardForm
          account={account}
          meta={meta}
          canSync={canSync}
          onDone={() => setEditing(false)}
          onSave={(next, name) => {
            setMetaPref(JSON.stringify(next));
            if (name !== account.name) {
              updateAccount.mutate({ account: { ...account, name } });
            }
            setEditing(false);
            if (next.payFrom && next.payFrom !== meta.payFrom) {
              void convertCardPayments(account.id, next.payFrom).then(
                async count => {
                  await queryClient.invalidateQueries();
                  if (count > 0) {
                    notify(
                      'message',
                      t(
                        '{{count}} card payments are now transfers from your bank account.',
                        { count },
                      ),
                    );
                  }
                },
              );
            }
          }}
        />
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------

type SyncService =
  | { state: 'checking' }
  // No service answered: the app works on its own, sync is an option.
  | { state: 'off' }
  | { state: 'on'; status: CcStatus }
  // The service answered with an error (for example, not logged in).
  | { state: 'error'; message: string };

function GmailStatus({
  service,
  syncing,
  onSyncAll,
}: {
  service: SyncService;
  syncing: boolean;
  onSyncAll: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  // No statement-sync service reachable (the usual case): say nothing.
  if (service.state === 'checking' || service.state === 'off') return null;

  const status = service.state === 'on' ? service.status : null;
  if (status?.configured) {
    return (
      <View style={{ ...card, gap: spacing.sm }}>
        <View style={{ ...row, justifyContent: 'space-between' }}>
          <Text style={{ fontWeight: 600 }}>
            <Trans>Gmail sync</Trans>
          </Text>
          <Button onPress={onSyncAll} isDisabled={syncing}>
            {syncing ? t('Syncing…') : t('Sync all cards')}
          </Button>
        </View>
        <Text
          style={{
            color: status.lastError ? theme.errorText : theme.pageTextSubdued,
          }}
        >
          {status.lastError ||
            (status.lastSync
              ? status.autoSyncMinutes > 0
                ? t(
                    'Gmail last checked {{date}}. Checked again every {{minutes}} minutes; press Sync to import.',
                    {
                      date: new Date(status.lastSync).toLocaleString(),
                      minutes: status.autoSyncMinutes,
                    },
                  )
                : t('Gmail last checked {{date}}.', {
                    date: new Date(status.lastSync).toLocaleString(),
                  })
              : t('Gmail has not been checked yet. Press Sync to import.'))}
        </Text>
      </View>
    );
  }

  // Not set up: a quiet, optional note instead of an error.
  return (
    <View style={{ gap: spacing.xs }}>
      <Button
        variant="bare"
        aria-expanded={open}
        onPress={() => setOpen(!open)}
        style={{
          alignSelf: 'flex-start',
          color: theme.pageTextSubdued,
          padding: '4px 0',
        }}
      >
        {open ? t('Hide email sync setup') : t('Email sync is optional')}
      </Button>
      {open && (
        <Text style={{ color: theme.pageTextSubdued, maxWidth: 560 }}>
          {service.state === 'error'
            ? service.message
            : status
              ? t('The sync service is running but Gmail is not set up yet.')
              : t(
                  'Cards work without it: upload CSV, OFX or QIF statements, or set the amount due by hand. To import alerts and PDF statements from Gmail automatically, run the cc-sync service next to your BudgX server (see extras/cc-sync in the source code).',
                )}
        </Text>
      )}
    </View>
  );
}

export function CreditCards() {
  const { t } = useTranslation();
  const notify = useNotify();
  const { data: accounts = [] } = useAccounts();
  const [prefs, savePrefs] = useSyncedPrefs();
  const createAccount = useCreateAccountMutation();
  const importCard = useImportCardTransactions();
  const [adding, setAdding] = useState<CcFoundCard | null | false>(false);
  const [service, setService] = useState<SyncService>({ state: 'checking' });
  const [found, setFound] = useState<CcFoundCard[]>([]);
  const [syncingAll, setSyncingAll] = useState(false);
  const canSync = service.state === 'on' && service.status.configured;

  const cards = accounts.filter(a => !a.closed && prefs[ccKey(a.id)]);
  const metaOf = (a: AccountEntity) =>
    readJson<CreditCardMeta>(prefs[ccKey(a.id)]);
  const untracked = found.filter(
    f => !cards.some(a => matchFound([f], metaOf(a))),
  );
  const format = useFormat();
  const { balances, readers } = useBalances(cards.map(a => a.id));
  const totalDue = cards.reduce(
    (sum, a) => sum + Math.max(0, -(balances[a.id] ?? 0)),
    0,
  );
  const totalLimit = cards.reduce((sum, a) => sum + (metaOf(a)?.limit ?? 0), 0);

  const refresh = async () => {
    try {
      const [s, c] = await Promise.all([ccApi.status(), ccApi.cards()]);
      setService({ state: 'on', status: s });
      setFound(c.cards);
    } catch (err) {
      setService(
        err instanceof CcApiError && !err.unreachable
          ? { state: 'error', message: err.message }
          : { state: 'off' },
      );
    }
  };

  const refreshRef = useRef(refresh);
  useEffect(() => {
    void refreshRef.current();
  }, []);

  // Pull from Gmail, then import each card's new transactions.
  const syncCards = async (
    targets: AccountEntity[],
    { quiet = false } = {},
  ) => {
    try {
      await ccApi.sync();
    } catch (err) {
      notify('error', errorText(err, t('Gmail sync failed.')));
      await refresh();
      return;
    }
    let added = 0;
    // One card failing (a bad statement, a lost connection) must not stop
    // the others from syncing.
    for (const account of targets) {
      const meta = metaOf(account);
      if (!meta?.gmailSync) continue;
      try {
        const { transactions } = await ccApi.transactions(
          meta.issuer.toUpperCase(),
          meta.last4,
          meta.trackFrom,
        );
        const res = await importCard(
          account.id,
          transactions as CcTransaction[],
        );
        added += res.added;
        savePrefs({
          [ccKey(account.id)]: JSON.stringify({
            ...meta,
            lastSynced: nowMs(),
          }),
        });
      } catch (err) {
        notify(
          'error',
          t('Could not sync {{name}}: {{reason}}', {
            name: account.name,
            reason: errorText(err, t('the import failed.')),
          }),
        );
      }
    }
    await refresh();
    if (!quiet || added > 0) {
      notify(
        'message',
        t('Gmail sync: {{count}} new transactions.', { count: added }),
      );
    }
  };

  const syncAll = async () => {
    setSyncingAll(true);
    try {
      await syncCards(cards);
    } finally {
      setSyncingAll(false);
    }
  };

  return (
    <View style={{ flexShrink: 0, gap: spacing.lg, paddingBottom: spacing.xl }}>
      {cards.length > 0 && (
        <StatGrid>
          <StatTile
            accent
            label={t('Total due on cards')}
            value={format(totalDue, 'financial-no-decimals')}
          />
          {totalLimit > 0 && (
            <StatTile
              label={t('Credit used')}
              value={`${Math.round((totalDue / totalLimit) * 100)}%`}
              hint={t('of {{limit}} limit', {
                limit: format(totalLimit, 'financial-no-decimals'),
              })}
            />
          )}
          <StatTile label={t('Cards')} value={String(cards.length)} />
        </StatGrid>
      )}
      <GmailStatus service={service} syncing={syncingAll} onSyncAll={syncAll} />
      <View style={row}>
        <Button variant="primary" onPress={() => setAdding(null)}>
          <Trans>+ Add credit card</Trans>
        </Button>
      </View>
      {untracked.length > 0 && adding === false && (
        <View style={{ ...card, gap: spacing.sm }}>
          <Text style={{ fontWeight: 600 }}>
            <Trans>Cards found in your email</Trans>
          </Text>
          {untracked.map(f => (
            <View
              key={f.key}
              style={{ ...row, justifyContent: 'space-between' }}
            >
              <Text>
                {[f.issuer, f.cardName, `••${f.last4}`]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              <Button onPress={() => setAdding(f)}>
                <Trans>Add this card</Trans>
              </Button>
            </View>
          ))}
        </View>
      )}
      {adding !== false && (
        <CardForm
          suggestion={adding}
          canSync={canSync}
          issuers={[...new Set(found.map(f => f.issuer))]}
          onDone={() => setAdding(false)}
          onSave={(meta, name, outstanding) =>
            createAccount.mutate(
              { name, balance: -outstanding / 100, offBudget: false },
              {
                onSuccess: id => {
                  savePrefs({ [ccKey(id)]: JSON.stringify(meta) });
                  setAdding(false);
                },
              },
            )
          }
        />
      )}
      {cards.length === 0 && adding === false && (
        <EmptyState Icon={SvgCreditCard} title={t('No credit cards yet')}>
          {canSync ? (
            <Trans>
              Add one, then sync it from Gmail or upload a statement.
            </Trans>
          ) : (
            <Trans>
              Add one, then upload a statement or set the amount due.
            </Trans>
          )}
        </EmptyState>
      )}
      {readers}
      <ItemGrid>
        {cards.map(account => (
          <CardItem
            key={account.id}
            account={account}
            found={matchFound(found, metaOf(account))}
            canSync={canSync}
            onSync={a => syncCards([a])}
          />
        ))}
      </ItemGrid>
    </View>
  );
}
