import { Trans, useTranslation } from 'react-i18next';

import * as monthUtils from '@actual-app/core/shared/months';
import { q } from '@actual-app/core/shared/query';
import type {
  CategoryEntity,
  TransactionEntity,
} from '@actual-app/core/types/models';

import { ActivityRow } from '#components/mobile/accounts/ActivityRow';
import { SkeletonRows } from '#components/mobile/SkeletonRows';
import { useAccounts } from '#hooks/useAccounts';
import { useCategoriesById } from '#hooks/useCategories';
import { useLocale } from '#hooks/useLocale';
import { usePayeesById } from '#hooks/usePayees';
import { useQuery } from '#hooks/useQuery';

import { HomeSection } from './HomeSection';

export function RecentActivity() {
  const { t } = useTranslation();
  const locale = useLocale();
  const { data: accounts = [] } = useAccounts();
  const { data: payeesById = {} } = usePayeesById();
  const { data: { list: categoriesById } = { list: {} } } = useCategoriesById();
  const { data } = useQuery<TransactionEntity>(
    () =>
      q('transactions')
        .filter({ is_parent: false, tombstone: false })
        .options({ splits: 'inline' })
        .orderBy([{ date: 'desc' }, { sort_order: 'desc' }])
        .limit(3)
        .select('*'),
    [],
  );
  if (data?.length === 0) return null;
  const today = monthUtils.currentDay();

  return (
    <HomeSection
      title={<Trans>Recent</Trans>}
      link={{ label: t('See all'), to: '/activity' }}
    >
      {!data && <SkeletonRows />}
      {data?.map(tx => {
        const category = tx.category
          ? (categoriesById as Record<string, CategoryEntity>)[tx.category]
          : undefined;
        return (
          <ActivityRow
            key={tx.id}
            id={tx.id}
            title={
              (tx.payee && payeesById[tx.payee]?.name) ||
              tx.notes ||
              category?.name ||
              t('Transaction')
            }
            details={[
              category?.name,
              tx.date === today
                ? t('Today')
                : tx.date === monthUtils.subDays(today, 1)
                  ? t('Yesterday')
                  : monthUtils.format(tx.date, 'd MMM', locale),
              accounts.find(a => a.id === tx.account)?.name,
            ]
              .filter(Boolean)
              .join(' · ')}
            categoryName={category?.name}
            amount={tx.amount}
          />
        );
      })}
    </HomeSection>
  );
}
