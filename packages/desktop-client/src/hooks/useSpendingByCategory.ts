import { q } from '@actual-app/core/shared/query';

import { useQuery } from './useQuery';

/** What each category cost in a month, largest first. */
export function useSpendingByCategory(month: string) {
  const { data } = useQuery<{ category: string | null; amount: number }>(
    () =>
      q('transactions')
        .filter({
          date: { $transform: '$month', $eq: month },
          'account.offbudget': false,
          'payee.transfer_acct': null,
          starting_balance_flag: false,
          amount: { $lt: 0 },
        })
        .groupBy(['category'])
        .select(['category', { amount: { $sum: '$amount' } }]),
    [month],
  );
  return (data ?? [])
    .flatMap(r => (r.category ? [{ id: r.category, spent: -r.amount }] : []))
    .sort((a, b) => b.spent - a.spent);
}
