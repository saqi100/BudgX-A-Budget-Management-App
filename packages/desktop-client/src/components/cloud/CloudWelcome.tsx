import { Trans } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgLogo } from '@actual-app/components/icons/logo';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { AmbientBackground } from '#components/AmbientBackground';
import { ThemeStyle } from '#style';

type CloudWelcomeProps = {
  onSignUp: () => void;
  onLogIn: () => void;
  onStartGuest: (options: { withImport: boolean }) => void;
};

/** First screen after the launch animation for someone who isn't signed in. */
export function CloudWelcome({
  onSignUp,
  onLogIn,
  onStartGuest,
}: CloudWelcomeProps) {
  const bigButton = {
    minHeight: 52,
    borderRadius: 16,
    fontSize: 16,
    fontWeight: 600,
  };

  return (
    <View
      style={{
        minHeight: '100vh',
        padding: '48px 24px calc(32px + env(safe-area-inset-bottom))',
        justifyContent: 'space-between',
        position: 'relative',
        backgroundColor: `color-mix(in srgb, ${theme.pageBackground} 90%, ${theme.cardShadow})`,
        color: theme.pageText,
      }}
    >
      <ThemeStyle />
      <AmbientBackground variant="launch" />
      <View style={{ gap: 16, marginTop: 40, zIndex: 1 }}>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 20,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.buttonPrimaryBackground,
          }}
        >
          <SvgLogo
            width={38}
            height={38}
            style={{ color: theme.buttonPrimaryText }}
          />
        </View>
        <Text style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.1 }}>
          <Trans>Welcome to BudgX</Trans>
        </Text>
        <Text
          style={{ fontSize: 16, lineHeight: 1.5, color: theme.pageTextLight }}
        >
          <Trans>A smart app for budgeting and managing your finances.</Trans>
        </Text>
      </View>

      <View
        style={{
          gap: 12,
          width: '100%',
          maxWidth: 420,
          alignSelf: 'center',
          zIndex: 1,
        }}
      >
        <Button variant="primary" onPress={onSignUp} style={bigButton}>
          <Trans>Sign up</Trans>
        </Button>
        <Button onPress={onLogIn} style={bigButton}>
          <Trans>Log in</Trans>
        </Button>
        <Button
          variant="bare"
          onPress={() => onStartGuest({ withImport: false })}
          style={{ ...bigButton, fontWeight: 500, fontSize: 15 }}
        >
          <Trans>Try without an account</Trans>
        </Button>
        <Button
          variant="bare"
          onPress={() => onStartGuest({ withImport: true })}
          style={{ ...bigButton, fontWeight: 500, fontSize: 15 }}
        >
          <Trans>Open a backup file</Trans>
        </Button>
      </View>
    </View>
  );
}
