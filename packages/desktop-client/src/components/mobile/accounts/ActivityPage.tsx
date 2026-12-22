import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Input } from '@actual-app/components/input';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import { q } from '@actual-app/core/shared/query';
import type { TransactionEntity } from '@actual-app/core/types/models';

import { LineIcon } from '#components/mobile/LineIcon';
import { SkeletonRows } from '#components/mobile/SkeletonRows';
import { MobilePageHeader, Page } from '#components/Page';
import { useAccounts } from '#hooks/useAccounts';
import { useCategoriesById } from '#hooks/useCategories';
import { useDateFormat } from '#hooks/useDateFormat';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { usePayeesById } from '#hooks/usePayees';
import { useQuery } from '#hooks/useQuery';
import * as queries from '#queries';
import { justDeleted } from '#style/rowMotion';

import { ActivityRow } from './ActivityRow';

// ponytail: newest 300 only; page in more if people scroll that far back.
const LIMIT = 300;

/** Every transaction, newest first, grouped by day, with search. */
export function ActivityPage() {
  const { t } = useTranslation();
  const locale = useLocale();
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';
  const currencySymbol = useFormat().currency.symbol;
  const [search, setSearch] = useState('');
  const [leaving, setLeaving] = useState(justDeleted);
  const { data: accounts = [] } = useAccounts();
  const { data: payeesById = {} } = usePayeesById();
  const { data: { list: categoriesById } = { list: {} } } = useCategoriesById();

  const { data } = useQuery<TransactionEntity>(() => {
    const base = q('transactions')
      .filter({ is_parent: false, tombstone: false })
      .options({ splits: 'inline' });
    const query = search.trim()
      ? queries.transactionsSearch(
          base,
          search.trim(),
          dateFormat,
          currencySymbol,
        )
      : base;
    return query
      .orderBy([{ date: 'desc' }, { sort_order: 'desc' }])
      .limit(LIMIT)
      .select('*');
  }, [search, dateFormat, currencySymbol]);

  const today = monthUtils.currentDay();
  const yesterday = monthUtils.subDays(today, 1);
  const dayLabel = (date: string) =>
    date === today
      ? t('Today')
      : date === yesterday
        ? t('Yesterday')
        : monthUtils.format(date, 'd MMM', locale);

  // A transaction deleted a moment ago stays just long enough to fold away.
  const rows = (data ?? []).filter(tx => tx.id !== leaving?.id);
  if (data && leaving) {
    const at = rows.findIndex(
      tx =>
        tx.date < leaving.date ||
        (tx.date === leaving.date &&
          (tx.sort_order ?? 0) < (leaving.sort_order ?? 0)),
    );
    rows.splice(at === -1 ? rows.length : at, 0, leaving);
  }

  const groups: Array<{ date: string; items: TransactionEntity[] }> = [];
  for (const tx of rows) {
    const last = groups[groups.length - 1];
    if (last?.date === tx.date) last.items.push(tx);
    else groups.push({ date: tx.date, items: [tx] });
  }

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Activity')}
          subtitle={t('Tap any entry to edit or delete')}
        />
      }
      padding={20}
    >
      <View
        data-testid="activity-page"
        className="fx-stagger"
        style={{ paddingBottom: 160, flexShrink: 0 }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            marginTop: 4,
            padding: '0 16px',
            height: 52,
            borderRadius: 16,
            border: `1px solid ${theme.tableBorder}`,
            backgroundColor: theme.cardBackground,
          }}
        >
          <span style={{ display: 'flex', color: theme.pageTextLight }}>
            <LineIcon size={19} strokeWidth={2.4}>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </LineIcon>
          </span>
          <Input
            aria-label={t('Search')}
            value={search}
            onChangeValue={setSearch}
            placeholder={t('Search Swiggy, groceries…')}
            style={{
              flex: 1,
              border: 0,
              padding: 0,
              fontSize: 15.5,
              backgroundColor: 'transparent',
            }}
          />
        </View>

        {!data && !search && <SkeletonRows count={7} />}
        {data && groups.length === 0 && (
          <Text
            style={{
              marginTop: 30,
              textAlign: 'center',
              color: theme.pageTextLight,
            }}
          >
            {search ? (
              <Trans>
                Nothing matches your search. Try a shop name or a category.
              </Trans>
            ) : (
              <Trans>Nothing yet. Tap + to add money in or out.</Trans>
            )}
          </Text>
        )}

        {groups.map(group => (
          <View key={group.date} style={{ marginTop: 20 }}>
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: 800,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: theme.pageTextLight,
                marginBottom: 4,
              }}
            >
              {dayLabel(group.date)}
            </Text>
            {group.items.map(tx => {
              const category = tx.category
                ? (categoriesById as Record<string, { name: string }>)[
                    tx.category
                  ]
                : undefined;
              const payee = tx.payee ? payeesById[tx.payee] : undefined;
              const account = accounts.find(a => a.id === tx.account);
              const title =
                payee?.name || tx.notes || category?.name || t('Transaction');
              const details = [
                payee?.transfer_acct ? t('Transfer') : category?.name,
                dayLabel(tx.date),
                account?.name,
              ]
                .filter(Boolean)
                .join(' · ');
              return (
                <ActivityRow
                  key={tx.id}
                  id={tx.id}
                  title={title}
                  details={details}
                  categoryName={category?.name}
                  amount={tx.amount}
                  onLeft={tx === leaving ? () => setLeaving(null) : undefined}
                />
              );
            })}
          </View>
        ))}
      </View>
    </Page>
  );
}
