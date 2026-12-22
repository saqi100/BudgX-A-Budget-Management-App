import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button, ButtonWithLoading } from '@actual-app/components/button';
import { Input } from '@actual-app/components/input';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { getCurrency } from '@actual-app/core/shared/currencies';
import { format as formatDate } from 'date-fns';

import { cloudEnabled, cloudSignOut, readCloudProfile } from '#cloud';
import type { CloudProfile } from '#cloud';
import { BottomSheet } from '#components/mobile/BottomSheet';
import { useAccounts } from '#hooks/useAccounts';
import { useLocale } from '#hooks/useLocale';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { makeProfilePicture } from '#util/profilePicture';

import { ProfileAvatar } from './ProfileAvatar';
import { useProfile } from './useProfile';

/** Who is using BudgX: picture, name, email and how their data is kept. */
export function ProfileSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { name, picture, setName, setPicture } = useProfile();
  const [typedName, setTypedName] = useState(name);
  const [account, setAccount] = useState<CloudProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [currencyCode] = useSyncedPref('defaultCurrencyCode');
  const { data: accounts = [] } = useAccounts();

  useEffect(() => {
    void readCloudProfile().then(setAccount);
  }, []);

  const saveName = () => {
    if (typedName.trim() !== name) setName(typedName.trim());
  };

  const choosePicture = async (file: File) => {
    setError(null);
    try {
      setPicture(await makeProfilePicture(file));
    } catch {
      setError(t('Could not open that picture. Try another one.'));
    }
  };

  const leave = async () => {
    setIsLeaving(true);
    setError(null);
    try {
      await cloudSignOut();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setIsLeaving(false);
  };

  const currency = currencyCode ? getCurrency(currencyCode) : null;
  const email = account?.email;

  return (
    <BottomSheet
      isOpen
      onClose={() => {
        saveName();
        onClose();
      }}
      title={t('Profile')}
    >
      <View
        data-testid="profile"
        style={{ alignItems: 'center', margin: '14px 0 4px' }}
      >
        <Button
          variant="bare"
          aria-label={t('Choose a profile picture')}
          className="fx-press"
          onPress={() => fileRef.current?.click()}
          style={{ padding: 0, borderRadius: 48 }}
        >
          <ProfileAvatar size={96} />
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          aria-label={t('Profile picture file')}
          onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void choosePicture(file);
          }}
        />
        <View style={{ flexDirection: 'row' }}>
          <LinkButton onPress={() => fileRef.current?.click()}>
            {picture ? t('Change picture') : t('Add picture')}
          </LinkButton>
          {picture && (
            <LinkButton onPress={() => setPicture('')}>
              <Trans>Remove</Trans>
            </LinkButton>
          )}
        </View>
      </View>
      {error && (
        <Text
          role="alert"
          style={{
            display: 'block',
            marginBottom: 8,
            fontSize: 13.5,
            textAlign: 'center',
            color: theme.errorText,
          }}
        >
          {error}
        </Text>
      )}
      <Text
        style={{
          display: 'block',
          marginBottom: 6,
          fontSize: 13.5,
          fontWeight: 700,
        }}
      >
        <Trans>Your name</Trans>
      </Text>
      <Input
        aria-label={t('Your name')}
        maxLength={40}
        placeholder={t('Add your name')}
        autoComplete="name"
        value={typedName}
        onChangeValue={setTypedName}
        onBlur={saveName}
        style={{
          boxSizing: 'border-box',
          width: '100%',
          height: 48,
          padding: '0 16px',
          borderRadius: 14,
          fontSize: 16,
        }}
      />
      <View
        style={{
          margin: '18px 0',
          padding: '2px 16px',
          borderRadius: 18,
          border: `1px solid ${theme.tableBorder}`,
          backgroundColor: theme.cardBackground,
          '& > *:last-child': { borderBottom: 0 },
        }}
      >
        {cloudEnabled && (
          <Detail label={t('Email')}>{email ?? t('Not logged in')}</Detail>
        )}
        {account?.joinedAt && (
          <Detail label={t('Member since')}>
            {formatDate(account.joinedAt, 'd MMMM yyyy', { locale })}
          </Detail>
        )}
        {email && (
          <Detail label={t('Last saved')}>
            {account?.savedAt
              ? formatDate(account.savedAt, 'd MMM yyyy, h:mm a', { locale })
              : t('Not yet')}
          </Detail>
        )}
        <Detail label={t('Currency')}>
          {currency ? `${currency.symbol} ${currency.code}` : t('None')}
        </Detail>
        <Detail label={t('Accounts')}>
          {accounts.filter(item => !item.closed).length}
        </Detail>
      </View>
      {cloudEnabled && account && !email && (
        <Text
          style={{
            display: 'block',
            marginBottom: 16,
            fontSize: 13.5,
            lineHeight: 1.45,
            color: theme.pageTextLight,
          }}
        >
          <Trans>
            Your data is only on this device. Close this and tap Log in at the
            top to keep it safe in your account.
          </Trans>
        </Text>
      )}
      {email && (
        <ButtonWithLoading
          isLoading={isLeaving}
          onPress={() => void leave()}
          style={{
            width: '100%',
            minHeight: 50,
            borderRadius: 16,
            fontSize: 16,
            fontWeight: 700,
            color: theme.errorText,
          }}
        >
          <Trans>Sign out</Trans>
        </ButtonWithLoading>
      )}
    </BottomSheet>
  );
}

function LinkButton({
  onPress,
  children,
}: {
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      variant="bare"
      onPress={onPress}
      style={{
        minHeight: 44,
        padding: '0 12px',
        fontSize: 14,
        fontWeight: 700,
        color: theme.pageTextLink,
      }}
    >
      {children}
    </Button>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
        minHeight: 48,
        borderBottom: `1px solid ${theme.tableBorder}`,
      }}
    >
      <Text style={{ flexShrink: 0, fontSize: 14, color: theme.pageTextLight }}>
        {label}
      </Text>
      <Text
        style={{
          minWidth: 0,
          padding: '8px 0',
          fontSize: 14.5,
          fontWeight: 700,
          textAlign: 'right',
          overflowWrap: 'anywhere',
        }}
      >
        {children}
      </Text>
    </View>
  );
}
