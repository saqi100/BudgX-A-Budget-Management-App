import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';

import { View } from '@actual-app/components/view';

import { MobilePageHeader, Page } from '#components/Page';
import { Savings } from '#components/savings';

/** On phones credit cards and loans live in the Accounts tab. */
export function MobileCreditCardsPage() {
  return <Navigate to="/accounts?view=cards" replace />;
}

export function MobileLoansPage() {
  return <Navigate to="/accounts?view=loans" replace />;
}

export function MobileSavingsPage() {
  const { t } = useTranslation();
  return (
    <Page header={<MobilePageHeader title={t('Savings')} />} padding={0}>
      <View style={{ padding: '4px 12px 15px', flexShrink: 0 }}>
        <Savings />
      </View>
    </Page>
  );
}
