import { useTranslation } from 'react-i18next';

import { View } from '@actual-app/components/view';

import { BankSync } from '#components/banksync';
import { MobilePageHeader, Page } from '#components/Page';
import { SettingsBackButton } from '#components/settings/SettingsBackButton';

export function MobileBankSyncPage() {
  const { t } = useTranslation();

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Bank & Payment Accounts')}
          leftContent={<SettingsBackButton />}
        />
      }
      padding={0}
    >
      <View style={{ padding: 15, flexShrink: 0 }}>
        <BankSync />
      </View>
    </Page>
  );
}
