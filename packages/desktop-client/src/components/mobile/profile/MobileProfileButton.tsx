import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';

import { ProfileAvatar } from './ProfileAvatar';
import { ProfileSheet } from './ProfileSheet';

/** The round picture at the right of each tab's header. Opens the profile. */
export function MobileProfileButton() {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button
        variant="bare"
        aria-label={t('Profile')}
        className="fx-press"
        style={{
          width: 44,
          height: 44,
          marginLeft: 6,
          padding: 0,
          borderRadius: 22,
        }}
        onPress={() => setIsOpen(true)}
      >
        <ProfileAvatar size={44} />
      </Button>
      {isOpen && <ProfileSheet onClose={() => setIsOpen(false)} />}
    </>
  );
}
