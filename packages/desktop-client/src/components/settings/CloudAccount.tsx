import React, { useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { ButtonWithLoading } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { cloudSignOut, deleteCloudAccount, isGuest, supabase } from '#cloud';

import { SettingsRow } from './SettingsRow';

export function CloudAccount() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState<'signout' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void supabase!.auth.getUser().then(({ data }) => {
      setEmail(data.user?.email ?? '');
    });
  }, []);

  async function run(kind: 'signout' | 'delete', fn: () => Promise<void>) {
    setBusy(kind);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(null);
    }
  }

  function onDelete() {
    if (
      window.confirm(
        t('Delete your account and your saved budget? This cannot be undone.'),
      )
    ) {
      void run('delete', deleteCloudAccount);
    }
  }

  return (
    <SettingsRow
      title={t('Account')}
      description={
        <View style={{ gap: 6 }}>
          {email ? (
            <>
              <Text>
                <Trans>Signed in as {{ email }}.</Trans>
              </Text>
              <Text style={{ color: theme.pageTextLight }}>
                <Trans>
                  Your budget is saved to your account a few seconds after each
                  change. Signing out removes it from this device.
                </Trans>
              </Text>
            </>
          ) : (
            <Text style={{ color: theme.warningText }}>
              <Trans>
                Not logged in. Your budget is only on this device; use Log in at
                the top of the screen to keep it safe in your account.
              </Trans>
            </Text>
          )}
          {error && <Text style={{ color: theme.errorText }}>{error}</Text>}
        </View>
      }
    >
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        <ButtonWithLoading
          isLoading={busy === 'signout'}
          isDisabled={busy != null}
          onPress={() => run('signout', cloudSignOut)}
        >
          {isGuest() ? t('Remove my data and start over') : t('Sign out')}
        </ButtonWithLoading>
        {email && (
          <ButtonWithLoading
            isLoading={busy === 'delete'}
            isDisabled={busy != null}
            onPress={onDelete}
          >
            <Trans>Delete account</Trans>
          </ButtonWithLoading>
        )}
      </View>
    </SettingsRow>
  );
}
