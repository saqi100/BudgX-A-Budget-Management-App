import { useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import {
  cloudEnabled,
  describeCloudState,
  isGuest,
  leaveWithoutSaving,
} from '#cloud';
import {
  resetLocalData,
  retryStartup,
  startupDiagnostics,
} from '#util/startupRecovery';

type ResetState = 'idle' | 'confirm' | 'working' | 'done' | 'failed';

/** Ways out when the app can't start, with details worth a screenshot. */
export function StartupRecovery({
  reason,
  message: idleMessage,
}: {
  reason: string;
  message?: string;
}) {
  const { t } = useTranslation();
  const [reset, setReset] = useState<ResetState>('idle');
  const [resetError, setResetError] = useState('');
  const [details, setDetails] = useState<string[]>([]);

  useEffect(() => {
    const load = async () => {
      const lines = await startupDiagnostics();
      setDetails(cloudEnabled ? [...lines, await describeCloudState()] : lines);
    };
    void load();
  }, []);

  const onReset = async () => {
    setReset('working');
    try {
      await resetLocalData();
      setReset('done');
      setTimeout(() => window.location.reload(), 1500);
    } catch (error) {
      setResetError(error instanceof Error ? error.message : String(error));
      setReset('failed');
    }
  };

  const message = {
    idle: idleMessage,
    confirm: isGuest()
      ? t(
          'Delete the budget on this device? You have no account, so there is no other copy.',
        )
      : t(
          'Delete the copy on this device? Your saved budget downloads again. Changes not yet saved to your account are lost.',
        ),
    working: t('Resetting local data…'),
    done: t('Local data was reset. Restarting…'),
    failed: t(
      'Local data could not be reset. Close every other BudgX tab, then try again.',
    ),
  }[reset];

  return (
    <View
      data-testid="stuck-loading-help"
      className="fx-fade-in"
      style={{
        marginTop: 24,
        maxWidth: 340,
        alignSelf: 'center',
        alignItems: 'center',
        gap: 10,
      }}
    >
      {message && (
        <Text
          role="status"
          style={{
            color: reset === 'failed' ? theme.errorText : theme.pageTextLight,
            textAlign: 'center',
            lineHeight: 1.4,
          }}
        >
          {message}
        </Text>
      )}
      {(reset === 'idle' || reset === 'failed') && (
        <>
          <Button variant="primary" onPress={retryStartup}>
            <Trans>Retry</Trans>
          </Button>
          <Button onPress={() => setReset('confirm')}>
            <Trans>Reset local data</Trans>
          </Button>
          {cloudEnabled && (
            <Button variant="bare" onPress={() => void leaveWithoutSaving()}>
              {isGuest() ? t('Back to start') : t('Sign out')}
            </Button>
          )}
        </>
      )}
      {reset === 'confirm' && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button onPress={() => setReset('idle')}>
            <Trans>Cancel</Trans>
          </Button>
          <Button variant="primary" onPress={onReset}>
            <Trans>Delete and restart</Trans>
          </Button>
        </View>
      )}
      <View
        data-testid="startup-diagnostics"
        style={{
          marginTop: 8,
          gap: 2,
          fontSize: 11,
          color: theme.pageTextSubdued,
          userSelect: 'text',
          overflowWrap: 'anywhere',
        }}
      >
        {[reason, resetError, ...details].filter(Boolean).map(line => (
          <Text key={line}>{line}</Text>
        ))}
      </View>
    </View>
  );
}
