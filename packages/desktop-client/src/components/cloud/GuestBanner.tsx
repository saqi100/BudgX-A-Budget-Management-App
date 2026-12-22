import { Trans } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

/** Shown while someone uses BudgX without an account. */
export function GuestBanner({ onLogIn }: { onLogIn: () => void }) {
  return (
    <View
      style={{
        flexShrink: 0,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 'calc(10px + env(safe-area-inset-top)) 16px 10px',
        borderBottom: `1px solid ${theme.tableBorder}`,
        backgroundColor: theme.cardBackground,
      }}
    >
      <Text
        style={{
          flex: 1,
          fontSize: 13,
          lineHeight: 1.4,
          color: theme.pageTextLight,
        }}
      >
        <Trans>
          <strong>Not logged in.</strong> Your data is only on this device and
          will be lost if you delete the app or clear its data.
        </Trans>
      </Text>
      <Button
        variant="primary"
        onPress={onLogIn}
        style={{ minHeight: 44, borderRadius: 12, fontWeight: 700 }}
      >
        <Trans>Log in</Trans>
      </Button>
    </View>
  );
}
