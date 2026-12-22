import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { send } from '@actual-app/core/platform/client/connection';
import { q } from '@actual-app/core/shared/query';
import type { ImportTransactionEntity } from '@actual-app/core/types/models';
import { useQueryClient } from '@tanstack/react-query';

import { useFormat } from '#hooks/useFormat';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { useSyncedPrefs } from '#hooks/useSyncedPrefs';
import { aqlQuery } from '#queries/aqlQuery';

import type { CcTransaction } from './ccApi';
import { ccKey } from './keys';

export { moneyToText, parseMoney } from './money';

/** Elevated card surface; tokens come from style/modern.css. */
export const card: CSSProperties = {
  border: '1px solid var(--fx-border-soft)',
  borderRadius: 'var(--fx-radius-card)',
  backgroundColor: theme.tableBackground,
  boxShadow: 'var(--fx-shadow-card)',
  padding: spacing.lg + 2,
  gap: spacing.md,
  animation: 'fx-rise .35s var(--fx-ease) both',
};

export const row = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: spacing.md,
} as const;

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {label}
      {children}
    </label>
  );
}

/** Milliseconds since 1970, for 'last synced' stamps. */
export function nowMs() {
  return Date.now();
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}

export function readJson<T>(value: string | null | undefined): T | null {
  try {
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
}

export function formatDate(date: string | null | undefined) {
  if (!date) return '';
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function daysUntil(date: string) {
  return Math.round(
    (Date.parse(`${date}T00:00:00`) - Date.parse(`${today()}T00:00:00`)) /
      86400000,
  );
}

/**
 * Imports card transactions into an account. Ids from the sync service keep
 * repeat imports from creating duplicates.
 */
export function useImportCardTransactions() {
  const queryClient = useQueryClient();
  const [prefs] = useSyncedPrefs();
  return async (accountId: string, txs: CcTransaction[]) => {
    if (txs.length === 0) return { added: 0, updated: 0, errors: [] };
    // Card payments become transfers from the bank account they are paid
    // from, so they are not counted as income.
    const payFrom = readJson<{ payFrom?: string }>(
      prefs[ccKey(accountId)],
    )?.payFrom;
    const transferPayee = payFrom ? await getTransferPayeeId(payFrom) : null;
    const transactions: ImportTransactionEntity[] = txs.map(t => ({
      account: accountId,
      date: t.date,
      amount: t.amount,
      ...(transferPayee &&
        isCardPayment(t.amount, t.payee) && { payee: transferPayee }),
      payee_name: t.payee,
      imported_payee: t.payee,
      notes:
        t.notes ??
        (t.foreign ? `${t.foreign.currency} ${t.foreign.amount}` : undefined),
      imported_id: `ccsync-${t.id}`,
      cleared: t.source === 'statement',
    }));
    const result = await send('transactions-import', {
      accountId,
      transactions,
      isPreview: false,
      opts: { payeeNameNormalization: 'title-case' },
    });
    await queryClient.invalidateQueries();
    return {
      added: result.added.length,
      updated: result.updated.length,
      errors: result.errors ?? [],
    };
  };
}

/**
 * Card balances are stored the accounting way (negative = you owe), but are
 * shown the way statements show them: the bill as a positive amount due.
 */
export function cardBalanceText(
  value: number,
  formatAmount: (amount: number) => string,
  labels: { due: string; credit: string },
) {
  if (value < 0) return `${formatAmount(-value)} ${labels.due}`;
  if (value > 0) return `${formatAmount(value)} ${labels.credit}`;
  return formatAmount(0);
}

/** A balance formatter for credit card accounts; undefined for others. */
export function useCardBalanceFormatter(accountId: string | undefined) {
  const { t } = useTranslation();
  const format = useFormat();
  const [cardPref] = useSyncedPref(ccKey(accountId ?? ''));
  if (!accountId || !cardPref) return undefined;
  return (value: unknown) =>
    cardBalanceText(Number(value ?? 0), amount => format(amount, 'financial'), {
      due: t('due'),
      credit: t('credit'),
    });
}

/** A credit on a card that looks like a bill payment (not a refund). */
export function isCardPayment(amount: number, description: string | null) {
  return (
    amount > 0 &&
    /payment|pymt|thank you|received|autopay|auto debit|neft|imps|bbps|bppy/i.test(
      description ?? '',
    )
  );
}

/** The payee that means "transfer to/from this account". */
export async function getTransferPayeeId(accountId: string) {
  const { data } = (await aqlQuery(
    q('payees').filter({ transfer_acct: accountId }).select(['id']),
  )) as { data: Array<{ id: string }> };
  return data[0]?.id ?? null;
}

/**
 * Turns bill payments already on a card into transfers from `bankId`, which
 * also records the matching withdrawal in the bank account.
 */
export async function convertCardPayments(cardId: string, bankId: string) {
  const transferPayee = await getTransferPayeeId(bankId);
  if (!transferPayee) return 0;
  const { data } = (await aqlQuery(
    q('transactions')
      .filter({
        account: cardId,
        amount: { $gt: 0 },
        starting_balance_flag: false,
        'payee.transfer_acct': null,
      })
      .select(['id', 'amount', 'imported_payee', 'payee.name']),
  )) as {
    data: Array<{
      id: string;
      amount: number;
      imported_payee: string | null;
      'payee.name': string | null;
    }>;
  };
  const payments = data.filter(
    tx =>
      isCardPayment(tx.amount, tx.imported_payee) ||
      isCardPayment(tx.amount, tx['payee.name']),
  );
  if (payments.length > 0) {
    await send('transactions-batch-update', {
      updated: payments.map(tx => ({ id: tx.id, payee: transferPayee })),
    });
  }
  return payments.length;
}
