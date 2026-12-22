import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import type { AccountEntity } from '@actual-app/core/types/models';

import { AddAccountSheet } from '#components/mobile/accounts/AddAccountSheet';
import { StatementSheet } from '#components/mobile/accounts/StatementSheet';
import { MobilePageHeader, Page } from '#components/Page';
import { useAccounts } from '#hooks/useAccounts';

import { AccountRow } from './AccountRow';
import { MoreGroup } from './MoreGroup';
import { MoreRow } from './MoreRow';
import { MoreTile } from './MoreTile';

/** Accounts and settings: all that is not on the bar. */
export function MorePage() {
  const { t } = useTranslation();
  const [isAdding, setIsAdding] = useState(false);
  const [uploadTo, setUploadTo] = useState<AccountEntity | null>(null);
  const { data: allAccounts = [] } = useAccounts();
  const accounts = allAccounts.filter(account => !account.closed);

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('More')}
          subtitle={t('Accounts, statements and settings')}
        />
      }
      padding={20}
    >
      <View
        data-testid="more-page"
        className="fx-stagger"
        style={{ paddingBottom: 160, flexShrink: 0 }}
      >
        <MoreGroup
          title={t('Accounts')}
          isList
          action={
            <Button
              variant="bare"
              onPress={() => setIsAdding(true)}
              style={{
                minHeight: 44,
                padding: '0 4px',
                fontSize: 13.5,
                fontWeight: 700,
                color: theme.pageTextLink,
              }}
            >
              <Trans>+ Add account</Trans>
            </Button>
          }
        >
          {accounts.length === 0 && (
            <Text
              style={{
                padding: '14px 0',
                fontSize: 14,
                color: theme.pageTextLight,
              }}
            >
              <Trans>
                Add your first account: a bank account, cash or a card.
              </Trans>
            </Text>
          )}
          {accounts.map(account => (
            <AccountRow
              key={account.id}
              account={account}
              onUpload={() => setUploadTo(account)}
            />
          ))}
          <MoreRow
            label={t('Manage accounts')}
            hint={t('Cards, loans and closed accounts')}
            to="/accounts"
          />
        </MoreGroup>

        <MoreGroup title={t('Advanced')}>
          <MoreTile
            icon={
              <path d="M12 20v-9M12 13c0-4 2.5-6 7-6 0 4-2.5 6-7 6zM12 15c0-3-2-5-6-5 0 3 2 5 6 5zM7 20h10" />
            }
            label={t('Savings & FIRE')}
            to="/savings"
          />
          <MoreTile
            icon={
              <>
                <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
                <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
                <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
                <path d="M16.75 13.5v6.5M13.5 16.75H20" />
              </>
            }
            label={t('Edit categories')}
            hint={t('Groups, income, rename or delete')}
            to="/budget/details"
          />
          <MoreTile
            icon={<path d="M13 3L5 14h6l-1 7 8-11h-6z" />}
            label={t('Rules')}
            hint={t('Auto-fill categories')}
            to="/rules"
          />
          <MoreTile
            icon={
              <>
                <circle cx="9" cy="8" r="3.5" />
                <path d="M3 20a6 6 0 0 1 12 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.5a6 6 0 0 1 3 5.5" />
              </>
            }
            label={t('Payees')}
            to="/payees"
          />
          <MoreTile
            icon={
              <>
                <path d="M4 4h8l8 8-8 8-8-8z" />
                <path d="M8.5 8.5h.01" />
              </>
            }
            label={t('Tags')}
            to="/tags"
          />
        </MoreGroup>

        <MoreGroup title={t('Settings')}>
          <MoreTile
            icon={
              <>
                <circle cx="12" cy="12" r="3.2" />
                <path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z" />
              </>
            }
            label={t('All settings')}
            hint={t('Appearance, currency, account and backups')}
            to="/settings"
          />
          <MoreTile
            icon={
              <>
                <circle cx="12" cy="12" r="9" />
                <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.6M12 16.8h.01" />
              </>
            }
            label={t('Help')}
            to="/help/"
          />
        </MoreGroup>
      </View>
      {uploadTo && (
        <StatementSheet
          key={uploadTo.id}
          account={uploadTo}
          onClose={() => setUploadTo(null)}
        />
      )}
      <AddAccountSheet isOpen={isAdding} onClose={() => setIsAdding(false)} />
    </Page>
  );
}
