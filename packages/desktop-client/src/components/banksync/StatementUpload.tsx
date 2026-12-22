import { useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Input } from '@actual-app/components/input';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import { send } from '@actual-app/core/platform/client/connection';
import { q } from '@actual-app/core/shared/query';

import {
  ccApi,
  CcApiError,
  isCcSyncAvailable,
} from '#components/creditcards/ccApi';
import { useFormat } from '#hooks/useFormat';
import { pushModal } from '#modals/modalsSlice';
import { addNotification } from '#notifications/notificationsSlice';
import { aqlQuery } from '#queries/aqlQuery';
import { useDispatch } from '#redux';

import {
  CONVERTED_TYPES,
  DIRECT_TYPES,
  statementAccept,
} from './statementTypes';

/** Whether the cc-sync service answers; false until known. */
export function useCcSyncAvailable() {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let active = true;
    void isCcSyncAvailable().then(value => {
      if (active) setAvailable(value);
    });
    return () => {
      active = false;
    };
  }, []);
  return available;
}

/**
 * Opens Actual's import screen for a statement. Excel and PDF statements are
 * converted to CSV first; a locked file asks for its password.
 */
export function useStatementUpload(
  accountId: string,
  onImported: (didChange: boolean) => void,
) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState<File | null>(null);
  const canConvert = useCcSyncAvailable();

  const format = useFormat();
  const notify = (type: 'error' | 'message', message: string) =>
    dispatch(addNotification({ notification: { type, message } }));

  // Makes the account show the statement's closing balance by adjusting its
  // opening balance (opening balances never count as income or spending).
  const matchBalance = async (balance: StatementBalance) => {
    try {
      const diff = await openingBalanceChange(accountId, balance);
      if (diff == null) return;
      notify(
        'message',
        diff === 0
          ? t('Balance matches the statement: {{amount}} on {{date}}.', {
              amount: format(balance.closing, 'financial'),
              date: balance.closingDate,
            })
          : t(
              'Balance set to {{amount}} on {{date}} to match the statement (opening balance changed by {{change}}).',
              {
                amount: format(balance.closing, 'financial'),
                date: balance.closingDate,
                change: format(diff, 'financial'),
              },
            ),
      );
    } catch {
      notify('error', t('Could not match the balance to the statement.'));
    }
  };

  const openImport = async (
    filename: string,
    contents: ArrayBuffer,
    balance?: StatementBalance | null,
  ) => {
    await send('upload-file-web', { filename, contents });
    dispatch(
      pushModal({
        modal: {
          name: 'import-transactions',
          options: {
            accountId,
            filename: `/uploads/${filename}`,
            onImported: async (didChange: boolean) => {
              // Only match the balance when the import actually ran.
              if (didChange && balance) await matchBalance(balance);
              onImported(didChange);
            },
          },
        },
      }),
    );
  };

  const upload = async (file: File, password?: string) => {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (DIRECT_TYPES.includes(ext)) {
      return openImport(`file.${ext}`, await file.arrayBuffer());
    }
    if (!CONVERTED_TYPES.includes(ext)) {
      notify(
        'error',
        canConvert
          ? t('Use a PDF, XLSX, XLS, CSV, TSV, OFX, QFX, QIF or XML statement.')
          : t('Use a CSV, TSV, OFX, QFX, QIF or XML statement.'),
      );
      return;
    }
    if (!canConvert) {
      notify(
        'error',
        t(
          'PDF and Excel statements need the optional cc-sync service. Download the statement as CSV, OFX or QIF instead.',
        ),
      );
      return;
    }
    setBusy(true);
    try {
      const { csv, balance } = await ccApi.convertStatement(file, password);
      setLocked(null);
      const bytes = new TextEncoder().encode(csv);
      await openImport('statement.csv', bytes.buffer as ArrayBuffer, balance);
    } catch (err) {
      if (err instanceof CcApiError && err.code === 'password') {
        setLocked(file);
        notify(
          'error',
          password
            ? t('That password did not open the file. Try again.')
            : t('This file is locked. Enter its password below.'),
        );
      } else {
        notify(
          'error',
          err instanceof CcApiError
            ? err.message
            : t('Could not read that statement.'),
        );
      }
    } finally {
      setBusy(false);
    }
  };

  return {
    busy,
    locked,
    upload,
    cancel: () => setLocked(null),
    accept: statementAccept(canConvert),
  };
}

export type StatementBalance = {
  /** Closing balance on closingDate, in cents. */
  closing: number;
  closingDate: string;
  openingDate: string;
};

/**
 * Changes the account's opening balance so its balance on the statement's
 * closing date equals the statement's. Returns the change made.
 */
async function openingBalanceChange(
  accountId: string,
  balance: StatementBalance,
) {
  const { data: current } = (await aqlQuery(
    q('transactions')
      .filter({ account: accountId, date: { $lte: balance.closingDate } })
      .calculate({ $sum: '$amount' }),
  )) as { data: number | null };
  const diff = balance.closing - (current ?? 0);
  if (diff === 0) return 0;

  // Only an opening balance on or before the closing date changes the
  // balance on that date; a later one would leave it wrong.
  const { data: openings } = (await aqlQuery(
    q('transactions')
      .filter({
        account: accountId,
        starting_balance_flag: true,
        date: { $lte: balance.closingDate },
      })
      .orderBy({ date: 'asc' })
      .select(['id', 'amount']),
  )) as { data: Array<{ id: string; amount: number }> };
  if (openings[0]) {
    await send('transactions-batch-update', {
      updated: [{ id: openings[0].id, amount: openings[0].amount + diff }],
    });
    return diff;
  }

  const { data: first } = (await aqlQuery(
    q('transactions')
      .filter({ account: accountId })
      .orderBy({ date: 'asc' })
      .limit(1)
      .select(['date']),
  )) as { data: Array<{ date: string }> };
  const date =
    first[0] && first[0].date < balance.openingDate
      ? first[0].date
      : balance.openingDate;
  const importedId = `stmt-opening-${accountId}-${Date.now()}`;
  await send('transactions-import', {
    accountId,
    transactions: [
      {
        account: accountId,
        date,
        amount: diff,
        payee_name: 'Starting Balance',
        notes: 'Opening balance from bank statement',
        imported_id: importedId,
        cleared: true,
      },
    ],
    isPreview: false,
  });
  const [{ data: added }, { data: categories }] = (await Promise.all([
    aqlQuery(
      q('transactions').filter({ imported_id: importedId }).select(['id']),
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
  return diff;
}

type PasswordFormProps = {
  file: File;
  busy: boolean;
  onOpen: (password: string) => void;
  onCancel: () => void;
};

export function StatementPasswordForm({
  file,
  busy,
  onOpen,
  onCancel,
}: PasswordFormProps) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        onOpen(password);
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'flex-end',
          gap: spacing.md,
        }}
      >
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {t('Password for {{name}} (used once, not saved)', {
            name: file.name,
          })}
          <Input
            type="password"
            value={password}
            onChangeValue={setPassword}
            autoComplete="off"
            autoFocus
          />
        </label>
        <Button type="submit" variant="primary" isDisabled={busy || !password}>
          <Trans>Open statement</Trans>
        </Button>
        <Button onPress={onCancel}>
          <Trans>Cancel</Trans>
        </Button>
      </View>
    </form>
  );
}
