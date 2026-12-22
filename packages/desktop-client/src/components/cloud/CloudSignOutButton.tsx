import React from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';

import { cloudSignOut, isGuest } from '#cloud';

export function CloudSignOutButton() {
  const { t } = useTranslation();

  return (
    <Button variant="bare" onPress={() => void cloudSignOut()}>
      {isGuest() ? t('Back to start') : t('Sign out')}
    </Button>
  );
}
