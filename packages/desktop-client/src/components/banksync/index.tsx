import { useRef, useState } from 'react';
import type { DragEvent, FormEvent, ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Input } from '@actual-app/components/input';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import type { AccountEntity } from '@actual-app/core/types/models';

import { useCreateAccountMutation, useUpdateAccountMutation } from '#accounts';
import { ccKey, loanKey, savingKey } from '#components/creditcards/keys';
import { CellValue } from '#components/spreadsheet/CellValue';
import { validateAccountName } from '#components/util/accountValidation';
import { useAccounts } from '#hooks/useAccounts';
import { useNavigate } from '#hooks/useNavigate';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { useSyncedPrefs } from '#hooks/useSyncedPrefs';
import { openAccountCloseModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';
import * as bindings from '#spreadsheet/bindings';

import {
  isValidWalletId,
  linkedAccountType,
  metaKey,
  readJson,
} from './linkedAccount';
import type { LinkedAccountMeta, LinkedAccountType } from './linkedAccount';
import { StatementPasswordForm, useStatementUpload } from './StatementUpload';

const card = {
  border: `1px solid ${theme.tableBorder}`,
  borderRadius: 6,
  backgroundColor: theme.tableBackground,
  padding: spacing.lg,
  gap: spacing.md,
};
const row = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: spacing.md,
} as const;

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {label}
      {children}
    </label>
  );
}

const TYPE_LABELS: Record<LinkedAccountType, string> = {
  checking: 'Checking',
  savings: 'Savings',
  wallet: 'Digital wallet / Payment app',
};

function AccountForm({
  account,
  meta,
  onSave,
  onDone,
}: {
  account?: AccountEntity;
  meta?: LinkedAccountMeta | null;
  onSave: (meta: LinkedAccountMeta, name: string, id?: string) => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const { data: accounts = [] } = useAccounts();
  const [type, setType] = useState(linkedAccountType(meta));
  const [name, setName] = useState(account?.name ?? '');
  const [provider, setProvider] = useState(meta?.provider ?? '');
  const [detail, setDetail] = useState(meta?.detail ?? '');
  const [extra, setExtra] = useState(meta?.extra ?? '');
  const [error, setError] = useState('');
  const isWallet = type === 'wallet';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const nameError = validateAccountName(name, account?.id ?? '', accounts);
    if (nameError) {
      return setError(nameError);
    }
    if (!provider.trim()) {
      return setError(
        isWallet ? t('Enter the payment app.') : t('Enter the bank name.'),
      );
    }
    if (!isWallet && detail && !/^\d{4}$/.test(detail)) {
      return setError(t('Enter only the last 4 digits.'));
    }
    if (isWallet && detail && !isValidWalletId(detail)) {
      return setError(
        t('Enter the wallet ID without spaces, like name@example.com.'),
      );
    }
    onSave(
      { ...meta, type, provider, detail, extra },
      name.trim(),
      account?.id,
    );
  };

  return (
    <form onSubmit={submit}>
      <View style={card}>
        <View style={row} role="radiogroup" aria-label={t('Account type')}>
          {(Object.keys(TYPE_LABELS) as LinkedAccountType[]).map(option => (
            <Button
              key={option}
              variant={type === option ? 'primary' : 'normal'}
              aria-pressed={type === option}
              onPress={() => setType(option)}
            >
              {t(TYPE_LABELS[option])}
            </Button>
          ))}
        </View>
        <View style={row}>
          <Field label={t('Nickname')}>
            <Input value={name} onChangeValue={setName} />
          </Field>
          <Field label={isWallet ? t('Payment app') : t('Bank name')}>
            <Input
              value={provider}
              onChangeValue={setProvider}
              placeholder={
                isWallet ? t('e.g. PayPal, Venmo, Wise') : t('e.g. Your bank')
              }
            />
          </Field>
          <Field label={isWallet ? t('Wallet ID') : t('Last 4 digits')}>
            <Input value={detail} onChangeValue={setDetail} />
          </Field>
          <Field label={isWallet ? t('Pays from') : t('Note')}>
            <Input
              value={extra}
              onChangeValue={setExtra}
              placeholder={isWallet ? t('e.g. Main checking') : undefined}
            />
          </Field>
        </View>
        {isWallet && (
          <Text style={{ color: theme.warningText }}>
            <Trans>
              Wallet payments made from a bank account also appear on that
              bank's statement. Import only one of the two, or they are counted
              twice.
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

function AccountCard({ account }: { account: AccountEntity }) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [metaPref, setMetaPref] = useSyncedPref(metaKey(account.id));
  const meta = readJson<LinkedAccountMeta>(metaPref);
  const type = linkedAccountType(meta);
  const updateAccount = useUpdateAccountMutation();
  const [editing, setEditing] = useState(false);

  const lastSynced = meta?.lastSynced;

  const statement = useStatementUpload(account.id, (didChange: boolean) => {
    if (didChange && meta) {
      setMetaPref(JSON.stringify({ ...meta, lastSynced: Date.now() }));
    }
  });
  const fileInput = useRef<HTMLInputElement>(null);

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) void statement.upload(file);
  };

  return (
    <div onDragOver={e => e.preventDefault()} onDrop={onDrop}>
      <View style={card}>
        <View style={{ ...row, justifyContent: 'space-between' }}>
          <View style={{ gap: 4 }}>
            <Text style={{ fontWeight: 600, fontSize: 15 }}>
              {account.name}
            </Text>
            <Text style={{ color: theme.pageTextSubdued }}>
              {[
                t(TYPE_LABELS[type]),
                meta?.provider,
                type !== 'wallet' && meta?.detail
                  ? `••${meta.detail}`
                  : meta?.detail,
                meta?.extra,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            <Text style={{ color: theme.pageTextSubdued }}>
              <Trans>Manual</Trans>
              {' · '}
              {lastSynced
                ? t('Last synced {{date}}', {
                    date: new Date(lastSynced).toLocaleString(),
                  })
                : t('Never synced')}
            </Text>
          </View>
          <CellValue<'account', 'balance'>
            binding={bindings.accountBalance(account.id)}
            type="financial"
          />
        </View>
        <View style={row}>
          <Button
            onPress={() => fileInput.current?.click()}
            isDisabled={statement.busy}
          >
            {statement.busy ? (
              <Trans>Reading statement…</Trans>
            ) : (
              <Trans>Upload statement</Trans>
            )}
          </Button>
          <input
            ref={fileInput}
            type="file"
            hidden
            accept={statement.accept}
            onChange={e => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void statement.upload(file);
            }}
          />
          <Button onPress={() => navigate(`/accounts/${account.id}`)}>
            <Trans>View transactions</Trans>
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
        {statement.locked && (
          <StatementPasswordForm
            file={statement.locked}
            busy={statement.busy}
            onOpen={password =>
              statement.locked &&
              void statement.upload(statement.locked, password)
            }
            onCancel={statement.cancel}
          />
        )}
        {editing && (
          <AccountForm
            account={account}
            meta={meta}
            onDone={() => setEditing(false)}
            onSave={(next, name) => {
              setMetaPref(JSON.stringify(next));
              if (name !== account.name) {
                updateAccount.mutate({ account: { ...account, name } });
              }
              setEditing(false);
            }}
          />
        )}
      </View>
    </div>
  );
}

/** True for a saving created on the Savings page (not a linked account). */
export function isOwnSaving(pref: string | undefined) {
  const saving = readJson<{ linked?: boolean }>(pref);
  return saving != null && !saving.linked;
}

export function BankSync() {
  const { data: accounts = [] } = useAccounts();
  const [adding, setAdding] = useState(false);
  const createAccount = useCreateAccountMutation();
  const [prefs, savePrefs] = useSyncedPrefs();
  // Credit cards and loans have their own pages.
  const openAccounts = accounts.filter(
    account =>
      !account.closed &&
      !prefs[ccKey(account.id)] &&
      !prefs[loanKey(account.id)] &&
      // Savings created on the Savings page (linked accounts stay here)
      !isOwnSaving(prefs[savingKey(account.id)]),
  );

  return (
    <View style={{ flexShrink: 0, gap: spacing.lg, paddingBottom: spacing.xl }}>
      <View style={row}>
        <Button variant="primary" onPress={() => setAdding(true)}>
          <Trans>+ Add Account</Trans>
        </Button>
      </View>
      {adding && (
        <AccountForm
          onDone={() => setAdding(false)}
          onSave={(meta, name) =>
            createAccount.mutate(
              { name, balance: 0, offBudget: false },
              {
                onSuccess: id => {
                  savePrefs({ [metaKey(id)]: JSON.stringify(meta) });
                  setAdding(false);
                },
              },
            )
          }
        />
      )}
      {openAccounts.length === 0 && !adding && (
        <Text style={{ fontSize: '1.1rem' }}>
          <Trans>
            No bank or payment accounts yet. Add one, then upload a statement.
          </Trans>
        </Text>
      )}
      {openAccounts.map(account => (
        <AccountCard key={account.id} account={account} />
      ))}
    </View>
  );
}
