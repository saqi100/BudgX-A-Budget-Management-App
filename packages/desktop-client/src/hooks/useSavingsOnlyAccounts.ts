import { useMemo } from 'react';

import type { AccountEntity } from '@actual-app/core/types/models';
import type { SyncedPrefs } from '@actual-app/core/types/prefs';

import { savingKey } from '#components/creditcards/keys';

import { useAccounts } from './useAccounts';
import { useSyncedPrefs } from './useSyncedPrefs';

/**
 * An off-budget account tracked on the Savings page. These are managed only
 * there, so the Accounts list, its totals and the default reports leave them
 * out. (An existing on-budget account linked to Savings stays everywhere.)
 */
export function isSavingsOnlyAccount(
  account: Pick<AccountEntity, 'id' | 'offbudget'>,
  prefs: SyncedPrefs,
) {
  return Boolean(account.offbudget) && Boolean(prefs[savingKey(account.id)]);
}

/** Ids of open accounts that belong only to the Savings page. */
export function useSavingsOnlyAccountIds(): string[] {
  const { data: accounts = [] } = useAccounts();
  const [prefs] = useSyncedPrefs();
  return accounts
    .filter(account => !account.closed && isSavingsOnlyAccount(account, prefs))
    .map(account => account.id)
    .sort();
}

/**
 * Accounts a report includes by default. Savings-only accounts are left out
 * unless the report's filters name accounts, so an explicit choice wins.
 */
export function useDefaultReportAccounts<
  Account extends Pick<AccountEntity, 'id' | 'offbudget'>,
>(
  accounts: Account[],
  conditions: ReadonlyArray<{ field: string }> = [],
): Account[] {
  const [prefs] = useSyncedPrefs();
  const namesAccounts = conditions.some(
    condition => condition.field === 'account',
  );
  // Stable between renders, so reports don't re-run their queries.
  return useMemo(
    () =>
      namesAccounts
        ? accounts
        : accounts.filter(account => !isSavingsOnlyAccount(account, prefs)),
    [accounts, prefs, namesAccounts],
  );
}
