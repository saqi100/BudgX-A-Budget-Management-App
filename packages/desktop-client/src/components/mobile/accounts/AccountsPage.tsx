import { forwardRef, useCallback, useRef } from 'react';
import type { ComponentPropsWithoutRef, CSSProperties } from 'react';
import type { DragItem } from 'react-aria';
import {
  DropIndicator,
  ListBox,
  ListBoxItem,
  useDragAndDrop,
} from 'react-aria-components';
import { Trans, useTranslation } from 'react-i18next';
import { Navigate, useLocation, useSearchParams } from 'react-router';

import { Button } from '@actual-app/components/button';
import {
  SvgAdd,
  SvgCheveronDown,
  SvgCheveronRight,
  SvgCreditCard,
} from '@actual-app/components/icons/v1';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { TextOneLine } from '@actual-app/components/text-one-line';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import { q } from '@actual-app/core/shared/query';
import { tsToRelativeTime } from '@actual-app/core/shared/util';
import type { AccountEntity } from '@actual-app/core/types/models';
import type { SyncedPrefs } from '@actual-app/core/types/prefs';
import { css } from '@emotion/css';
import type { Locale } from 'date-fns';
import type { TFunction } from 'i18next';

import { useMoveAccountMutation, useSyncAndDownloadMutation } from '#accounts';
import { isAccountFailedSync } from '#accounts/syncStatus';
import { BigAmount } from '#components/BigAmount';
import { CreditCards } from '#components/creditcards';
import type { CreditCardMeta } from '#components/creditcards';
import { ccKey, loanKey } from '#components/creditcards/keys';
import {
  readJson,
  useCardBalanceFormatter,
} from '#components/creditcards/shared';
import { Loans } from '#components/loans';
import type { LoanMeta } from '#components/loans';
import { SECTION_LABEL_STYLE } from '#components/mobile/budget/ExpenseGroupListItem';
import { MOBILE_NAV_HEIGHT } from '#components/mobile/MobileNavTabs';
import { PullToRefresh } from '#components/mobile/PullToRefresh';
import { SegmentedSwitch } from '#components/mobile/SegmentedSwitch';
import { MobilePageHeader, Page } from '#components/Page';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { CellValue, CellValueText } from '#components/spreadsheet/CellValue';
import { useAccounts } from '#hooks/useAccounts';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { useLocalPref } from '#hooks/useLocalPref';
import { useNavigate } from '#hooks/useNavigate';
import { useSavingsOnlyAccountIds } from '#hooks/useSavingsOnlyAccounts';
import { useSheetValue } from '#hooks/useSheetValue';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { useSyncedPrefs } from '#hooks/useSyncedPrefs';
import { replaceModal } from '#modals/modalsSlice';
import { useDispatch, useSelector } from '#redux';
import type { Binding, SheetFields } from '#spreadsheet';
import * as bindings from '#spreadsheet/bindings';

const ROW_HEIGHT = 58;

// Virtual account id for the all-accounts transaction list (/accounts/all)
export const ALL_ACCOUNTS_ID = 'all';

type AccountHeaderProps<SheetFieldName extends SheetFields<'account'>> = {
  id: string;
  name: string;
  amount: Binding<'account', SheetFieldName>;
  style?: CSSProperties;
  showCheveronDown?: boolean;
  onPress?: () => void;
};

function AccountHeader<SheetFieldName extends SheetFields<'account'>>({
  id,
  name,
  amount,
  style = {},
  showCheveronDown = false,
  onPress,
}: AccountHeaderProps<SheetFieldName>) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const Cheveron = showCheveronDown ? SvgCheveronDown : SvgCheveronRight;

  return (
    <Button
      variant="bare"
      aria-label={t('View {{name}} transactions', { name })}
      onPress={onPress ? onPress : () => navigate(`/accounts/${id}`)}
      style={{
        height: ROW_HEIGHT,
        width: '100%',
        padding: '0 18px',
        color: theme.pageTextLight,
        ...style,
      }}
      // to match the feel of the other account buttons
      className={css([
        {
          '&[data-pressed], &[data-hovered]': {
            backgroundColor: 'transparent',
            transform: 'translateY(1px)',
          },
        },
      ])}
    >
      <View style={{ flex: 1, alignItems: 'center', flexDirection: 'row' }}>
        <Text size="extra-large" data-testid="name">
          {name}
        </Text>
        <Cheveron
          style={{
            flexShrink: 0,
            color: theme.pageTextLight,
            marginLeft: 5,
          }}
          width={styles.text.fontSize}
          height={styles.text.fontSize}
        />
      </View>
      <CellValue binding={amount} type="financial">
        {props => (
          <CellValueText<'account', SheetFieldName>
            {...props}
            style={{ ...styles.text }}
          />
        )}
      </CellValue>
    </Button>
  );
}

type AccountListItemProps = ComponentPropsWithoutRef<
  typeof ListBoxItem<AccountEntity>
> & {
  isUpdated: boolean;
  isConnected: boolean;
  isPending: boolean;
  isFailed: boolean;
  getBalanceQuery: (
    accountId: AccountEntity['id'],
  ) => Binding<'account', 'balance'>;
  onSelect: (account: AccountEntity) => void;
};

function AccountListItem({
  isUpdated,
  isConnected,
  isPending,
  isFailed,
  getBalanceQuery,
  onSelect,
  ...props
}: AccountListItemProps) {
  const { value: account } = props;
  const { t } = useTranslation();
  const format = useFormat();
  const locale = useLocale();
  const cardFormatter = useCardBalanceFormatter(account?.id);
  const [cardPref] = useSyncedPref(ccKey(account?.id ?? ''));
  const [loanPref] = useSyncedPref(loanKey(account?.id ?? ''));

  if (!account) {
    return null;
  }

  const subtitle = accountSubtitle(account, {
    card: readJson<CreditCardMeta>(cardPref),
    loan: readJson<LoanMeta>(loanPref),
    format: amount => format(amount, 'financial-no-decimals'),
    t,
    locale,
  });

  return (
    <ListBoxItem
      textValue={account.name}
      className={css({
        borderBottom: `1px solid ${theme.tableBorder}`,
        '&:last-child': {
          borderBottom: 'none',
        },
      })}
      {...props}
    >
      {itemProps => (
        <Button
          {...itemProps}
          style={{
            minHeight: ROW_HEIGHT,
            width: '100%',
            backgroundColor: theme.tableBackground,
            border: 'none',
            borderRadius: 0,
            padding: '10px 14px',
            gap: 10,
          }}
          data-testid="account-list-item"
          onPress={() => onSelect(account)}
        >
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {isConnected && (
                <View
                  style={{
                    backgroundColor: isPending
                      ? theme.sidebarItemBackgroundPending
                      : isFailed
                        ? theme.sidebarItemBackgroundFailed
                        : theme.sidebarItemBackgroundPositive,
                    marginRight: 6,
                    width: 7,
                    flexShrink: 0,
                    height: 7,
                    borderRadius: 7,
                  }}
                />
              )}
              <TextOneLine
                style={{
                  fontSize: 15,
                  fontWeight: 500,
                  color: isUpdated ? theme.mobileAccountText : theme.pageText,
                }}
                data-testid="account-name"
              >
                {account.name}
              </TextOneLine>
            </View>
            {subtitle && (
              <TextOneLine
                style={{ fontSize: 12, color: theme.pageTextSubdued }}
              >
                {subtitle}
              </TextOneLine>
            )}
          </View>
          <CellValue binding={getBalanceQuery(account.id)} type="financial">
            {props => (
              <CellValueText<'account', 'balance'>
                {...props}
                style={{
                  ...styles.tnum,
                  fontSize: 15,
                  fontWeight: 600,
                  color:
                    Number(props.value) < 0
                      ? theme.numberNegative
                      : theme.pageText,
                }}
                data-testid="account-balance"
                formatter={cardFormatter}
              />
            )}
          </CellValue>
        </Button>
      )}
    </ListBoxItem>
  );
}

/** The grey line under an account's name: its card, loan or sync details. */
function accountSubtitle(
  account: AccountEntity,
  {
    card,
    loan,
    format,
    t,
    locale,
  }: {
    card: CreditCardMeta | null;
    loan: LoanMeta | null;
    format: (amount: number) => string;
    t: TFunction;
    locale: Locale;
  },
) {
  const parts: string[] = [];
  const last4 = card?.last4 || loan?.accountLast4 || account.mask;
  if (last4) parts.push(`•• ${last4}`);
  if (card) {
    if (card.limit) {
      parts.push(t('limit {{amount}}', { amount: format(card.limit) }));
    }
  } else if (loan) {
    if (loan.lender) parts.push(loan.lender);
    if (loan.emi) parts.push(t('EMI {{amount}}', { amount: format(loan.emi) }));
  } else if (account.last_sync) {
    parts.push(
      t('synced {{when}}', {
        when: tsToRelativeTime(account.last_sync, locale),
      }),
    );
  } else if (isCashAccount(account)) {
    parts.push(t('Wallet'));
  }
  if (account.closed) parts.push(t('Closed'));
  return parts.join(' · ');
}

function isCashAccount(account: Pick<AccountEntity, 'name'>) {
  return /\b(cash|wallet)\b/i.test(account.name);
}

function EmptyMessage({ onAddAccount }: { onAddAccount: () => void }) {
  return (
    <View
      style={{
        minHeight: `calc(100vh - ${MOBILE_NAV_HEIGHT}px - 140px)`,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 30,
        gap: 15,
      }}
    >
      <SvgCreditCard
        width={70}
        height={70}
        style={{ color: theme.pageTextSubdued }}
      />
      <Text
        style={{
          ...styles.largeText,
          fontWeight: 600,
          textAlign: 'center',
        }}
      >
        <Trans>Add your first account</Trans>
      </Text>
      <Text
        style={{
          ...styles.text,
          textAlign: 'center',
          color: theme.pageTextLight,
          lineHeight: 1.5,
          maxWidth: 340,
        }}
      >
        <Trans>
          Accounts hold your transactions, like everyday spending, savings,
          credit cards, or cash. Add one to start tracking your money.
        </Trans>
      </Text>
      <Button
        variant="primary"
        style={{
          padding: '12px 20px',
          fontSize: 15,
          minHeight: styles.mobileMinHeight,
          marginTop: 10,
        }}
        onPress={onAddAccount}
      >
        <Trans>Add account</Trans>
      </Button>
    </View>
  );
}

type AccountSection = {
  id: 'onbudget' | 'cash' | 'cards' | 'loans' | 'offbudget';
  label: string;
  accounts: AccountEntity[];
};

/**
 * Splits open accounts into the groups the Accounts page shows: bank
 * accounts, cash, credit cards, loans, and other off-budget accounts.
 */
function groupAccounts(
  accounts: AccountEntity[],
  prefs: SyncedPrefs,
  t: TFunction,
): AccountSection[] {
  const kind = (account: AccountEntity): AccountSection['id'] => {
    if (prefs[ccKey(account.id)]) return 'cards';
    if (prefs[loanKey(account.id)]) return 'loans';
    if (isCashAccount(account)) return 'cash';
    return account.offbudget ? 'offbudget' : 'onbudget';
  };
  const labels: Record<AccountSection['id'], string> = {
    onbudget: t('Bank accounts'),
    cash: t('Cash'),
    cards: t('Credit cards'),
    loans: t('Loans'),
    offbudget: t('Other accounts'),
  };
  return (Object.keys(labels) as Array<AccountSection['id']>)
    .map(id => ({
      id,
      label: labels[id],
      accounts: accounts.filter(account => kind(account) === id),
    }))
    .filter(section => section.accounts.length > 0);
}

/** Sum of the given accounts' balances. */
function accountsBalance(key: string, accountIds: readonly string[]) {
  return {
    name: `account-group-balance-${key}`,
    query: q('transactions')
      .filter({ account: { $oneof: [...accountIds] } })
      .calculate({ $sum: '$amount' }),
  } satisfies Binding<'account', `account-group-balance-${string}`>;
}

function SectionLabel({
  label,
  sectionId,
  accountIds,
  onPress,
}: {
  label: string;
  sectionId: string;
  accountIds: string[];
  onPress?: () => void;
}) {
  const format = useFormat();
  const total =
    useSheetValue<'account', `account-group-balance-${string}`>(
      accountsBalance(
        `section-${sectionId}-${accountIds.join(',')}`,
        accountIds,
      ),
    ) ?? 0;
  const content = (
    <>
      <Text>{label}</Text>
      <PrivacyFilter>
        <Text style={{ ...styles.tnum, letterSpacing: 0 }}>
          {format(total, 'financial-no-decimals')}
        </Text>
      </PrivacyFilter>
    </>
  );
  return onPress ? (
    <Button
      variant="bare"
      onPress={onPress}
      style={{ ...SECTION_LABEL_STYLE, width: '100%' }}
    >
      {content}
    </Button>
  ) : (
    <View style={SECTION_LABEL_STYLE}>{content}</View>
  );
}

/**
 * The large total at the top: what all open accounts add up to, and how
 * much that changed since the start of the month.
 */
function NetWorthCard({
  total,
  accountIds,
  onPress,
}: {
  total: Binding<'account', 'accounts-balance-visible'>;
  accountIds: string[];
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const value =
    useSheetValue<'account', 'accounts-balance-visible'>(total) ?? 0;
  const monthStart = monthUtils.firstDayOfMonth(monthUtils.currentDay());
  const change =
    useSheetValue<'account', `account-group-balance-${string}`>({
      name: `account-group-balance-month-change-${monthStart}-${accountIds.join(',')}`,
      query: q('transactions')
        .filter({
          account: { $oneof: accountIds },
          date: { $gte: monthStart },
          starting_balance_flag: false,
        })
        .calculate({ $sum: '$amount' }),
    }) ?? 0;

  return (
    <Button
      variant="bare"
      className="fx-card"
      onPress={onPress}
      aria-label={t('Net worth {{amount}}. View all transactions', {
        amount: format(value, 'financial'),
      })}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        textAlign: 'left',
        gap: 6,
        padding: 18,
        margin: '8px 12px 0',
      }}
    >
      <Text
        style={{ fontSize: 14, fontWeight: 500, color: theme.pageTextLight }}
      >
        <Trans>Net worth</Trans>
      </Text>
      <BigAmount
        value={value}
        size={36}
        color={value < 0 ? theme.numberNegative : theme.pageText}
      />
      <PrivacyFilter>
        <Text style={{ fontSize: 12, color: theme.pageTextSubdued }}>
          <Text
            style={{
              fontWeight: 600,
              color: change < 0 ? theme.numberNegative : theme.numberPositive,
            }}
          >
            {(change > 0 ? '+' : '') + format(change, 'financial-no-decimals')}
          </Text>{' '}
          {t('this month')}
        </Text>
      </PrivacyFilter>
    </Button>
  );
}

type AllAccountListProps = {
  accounts: AccountEntity[];
  getAccountBalance: (
    accountId: AccountEntity['id'],
  ) => Binding<'account', 'balance'>;
  getAllAccountsBalance: () => Binding<'account', 'accounts-balance-visible'>;
  getClosedAccountsBalance: () => Binding<'account', 'closed-accounts-balance'>;
  onAddAccount: () => void;
  onOpenAccount: (account: AccountEntity) => void;
  onSync: () => Promise<void>;
};

function AllAccountList({
  accounts,
  getAccountBalance,
  getAllAccountsBalance,
  getClosedAccountsBalance,
  onAddAccount,
  onOpenAccount,
  onSync,
}: AllAccountListProps) {
  const { t } = useTranslation();
  const onBudgetAccounts = accounts.filter(
    account => account.offbudget === 0 && account.closed === 0,
  );
  const offBudgetAccounts = accounts.filter(
    account => account.offbudget === 1 && account.closed === 0,
  );
  const closedAccounts = accounts.filter(account => account.closed === 1);
  const navigate = useNavigate();
  const [prefs] = useSyncedPrefs();
  const sections = groupAccounts(
    [...onBudgetAccounts, ...offBudgetAccounts],
    prefs,
    t,
  );

  // Bank accounts, credit cards and loans share one tab; ?view= picks one.
  const [searchParams, setSearchParams] = useSearchParams();
  const viewParam = searchParams.get('view');
  const view =
    viewParam === 'cards' || viewParam === 'loans' ? viewParam : 'accounts';

  const closedAccountsRef = useRef<HTMLDivElement | null>(null);
  const [showClosedAccounts, setShowClosedAccountsPref] = useLocalPref(
    'ui.showClosedAccounts',
  );

  const onToggleClosedAccounts = () => {
    const toggledState = !showClosedAccounts;
    setShowClosedAccountsPref(toggledState);
    if (toggledState) {
      // Make sure to scroll to the closed accounts when the user presses
      // on the account header, otherwise it's not clear that the accounts are there.
      // Delay the scroll until the component is rendered, otherwise the scroll
      // won't work.
      setTimeout(() => {
        closedAccountsRef.current?.scrollIntoView({ behavior: 'smooth' });
      });
    }
  };

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Accounts')}
          rightContent={
            <Button
              variant="bare"
              aria-label={t('Add account')}
              className="fx-press"
              style={{
                width: 34,
                height: 34,
                margin: '8px 0 8px 4px',
                padding: 0,
                borderRadius: 17,
                backgroundColor: theme.pillBackgroundLight,
                color: theme.pageText,
              }}
              onPress={onAddAccount}
            >
              <SvgAdd width={14} height={14} />
            </Button>
          }
        />
      }
      padding={0}
    >
      <View
        data-testid="accounts-view-switch"
        style={{ padding: '4px 12px 12px', flexShrink: 0 }}
      >
        <SegmentedSwitch
          aria-label={t('Show')}
          options={[
            { id: 'accounts', label: t('Bank') },
            { id: 'cards', label: t('Cards') },
            { id: 'loans', label: t('Loans') },
          ]}
          value={view}
          onChange={next =>
            setSearchParams(next === 'accounts' ? {} : { view: next }, {
              replace: true,
            })
          }
        />
      </View>
      {view !== 'accounts' ? (
        <View
          style={{
            padding: '4px 12px',
            paddingBottom: MOBILE_NAV_HEIGHT,
            flexShrink: 0,
          }}
        >
          {view === 'cards' ? <CreditCards /> : <Loans />}
        </View>
      ) : accounts.length === 0 ? (
        <EmptyMessage onAddAccount={onAddAccount} />
      ) : (
        <PullToRefresh onRefresh={onSync}>
          <View
            aria-label={t('Account list')}
            style={{ paddingBottom: MOBILE_NAV_HEIGHT }}
          >
            <NetWorthCard
              total={getAllAccountsBalance()}
              accountIds={accounts
                .filter(account => !account.closed)
                .map(account => account.id)}
              onPress={() => navigate(`/accounts/${ALL_ACCOUNTS_ID}`)}
            />
            {sections.map(section => (
              <View key={section.id} style={{ padding: '0 12px' }}>
                <SectionLabel
                  label={section.label}
                  accountIds={section.accounts.map(account => account.id)}
                  sectionId={section.id}
                  onPress={
                    section.id === 'onbudget' || section.id === 'offbudget'
                      ? () => navigate(`/accounts/${section.id}`)
                      : undefined
                  }
                />
                <AccountList
                  aria-label={section.label}
                  accounts={section.accounts}
                  getAccountBalance={getAccountBalance}
                  onOpenAccount={onOpenAccount}
                />
              </View>
            ))}
            {closedAccounts.length > 0 && (
              <AccountHeader
                id="closed"
                name={t('Closed')}
                onPress={onToggleClosedAccounts}
                amount={getClosedAccountsBalance()}
                style={{ marginTop: 20 }}
                showCheveronDown={showClosedAccounts}
              />
            )}
            {showClosedAccounts && (
              <View style={{ padding: '0 12px' }}>
                <AccountList
                  aria-label={t('Closed accounts')}
                  accounts={closedAccounts}
                  getAccountBalance={getAccountBalance}
                  onOpenAccount={onOpenAccount}
                  ref={el => {
                    if (el) closedAccountsRef.current = el;
                  }}
                />
              </View>
            )}
          </View>
        </PullToRefresh>
      )}
    </Page>
  );
}

type AccountListProps = {
  'aria-label': string;
  accounts: AccountEntity[];
  getAccountBalance: (
    accountId: AccountEntity['id'],
  ) => Binding<'account', 'balance'>;
  onOpenAccount: (account: AccountEntity) => void;
};

const AccountList = forwardRef<HTMLDivElement, AccountListProps>(
  (
    {
      'aria-label': ariaLabel,
      accounts,
      getAccountBalance: getBalanceBinding,
      onOpenAccount,
    }: AccountListProps,
    ref,
  ) => {
    const syncingAccountIds = useSelector(
      state => state.account.accountsSyncing,
    );
    const updatedAccounts = useSelector(state => state.account.updatedAccounts);

    const moveAccount = useMoveAccountMutation();

    const { dragAndDropHooks } = useDragAndDrop({
      getItems: keys =>
        [...keys].map(
          key =>
            ({
              'text/plain': key as AccountEntity['id'],
            }) as DragItem,
        ),
      renderDropIndicator: target => {
        return (
          <DropIndicator
            target={target}
            className={css({
              '&[data-drop-target]': {
                height: 4,
                backgroundColor: theme.tableBorderSeparator,
                opacity: 1,
                borderRadius: 4,
              },
            })}
          />
        );
      },
      onReorder: e => {
        const [key] = e.keys;
        const accountIdToMove = key as AccountEntity['id'];
        const targetAccountId = e.target.key as AccountEntity['id'];

        if (e.target.dropPosition === 'before') {
          moveAccount.mutate({
            id: accountIdToMove,
            targetId: targetAccountId,
          });
        } else if (e.target.dropPosition === 'after') {
          const targetAccountIndex = accounts.findIndex(
            account => account.id === e.target.key,
          );
          if (targetAccountIndex === -1) {
            throw new Error(
              `Internal error: account with ID ${targetAccountId} not found.`,
            );
          }

          const nextToTargetAccount = accounts[targetAccountIndex + 1];

          moveAccount.mutate({
            id: accountIdToMove,
            // Due to the way `moveAccount` works, we use the account next to the
            // actual target account here because `moveAccount` always shoves the
            // account *before* the target account.
            // On the other hand, using `null` as `targetId`moves the account
            // to the end of the list.
            targetId: nextToTargetAccount?.id || null,
          });
        }
      },
    });
    return (
      <ListBox
        aria-label={ariaLabel}
        items={accounts}
        dependencies={[syncingAccountIds, updatedAccounts]}
        dragAndDropHooks={dragAndDropHooks}
        ref={ref}
        className="fx-list"
        style={{
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {account => (
          <AccountListItem
            key={account.id}
            id={account.id}
            value={account}
            isUpdated={updatedAccounts && updatedAccounts.includes(account.id)}
            isConnected={!!account.bank}
            isPending={syncingAccountIds.includes(account.id)}
            isFailed={isAccountFailedSync(account)}
            getBalanceQuery={getBalanceBinding}
            onSelect={onOpenAccount}
          />
        )}
      </ListBox>
    );
  },
);

AccountList.displayName = 'AccountList';

export function AccountsPage() {
  const location = useLocation();
  const dispatch = useDispatch();
  const { data: allAccounts = [] } = useAccounts();
  // Savings accounts are managed on the Savings page, not listed here.
  const savingsOnlyIds = useSavingsOnlyAccountIds();
  const accounts = allAccounts.filter(
    account => !savingsOnlyIds.includes(account.id),
  );
  const [_numberFormat] = useSyncedPref('numberFormat');
  const numberFormat = _numberFormat || 'comma-dot';
  const [hideFraction] = useSyncedPref('hideFraction');

  const navigate = useNavigate();

  const onOpenAccount = useCallback(
    (account: AccountEntity) => {
      void navigate(`/accounts/${account.id}`);
    },
    [navigate],
  );

  const onAddAccount = useCallback(() => {
    dispatch(replaceModal({ modal: { name: 'add-account', options: {} } }));
  }, [dispatch]);

  const syncAndDownload = useSyncAndDownloadMutation();
  const onSync = useCallback(async () => {
    syncAndDownload.mutate({});
  }, [syncAndDownload]);

  // Drill-downs (e.g. report activity) land on /accounts with filter
  // conditions in the location state; show them as filtered transactions.
  const filterConditions = location?.state?.filterConditions || [];
  if (filterConditions.length > 0) {
    return (
      <Navigate
        to={`/accounts/${ALL_ACCOUNTS_ID}`}
        state={location.state}
        replace
      />
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <AllAccountList
        // This key forces the whole table rerender when the number
        // format changes
        key={numberFormat + hideFraction}
        accounts={accounts}
        getAccountBalance={bindings.accountBalance}
        getAllAccountsBalance={() =>
          bindings.visibleAccountBalance(savingsOnlyIds)
        }
        getClosedAccountsBalance={bindings.closedAccountBalance}
        onAddAccount={onAddAccount}
        onOpenAccount={onOpenAccount}
        onSync={onSync}
      />
    </View>
  );
}
