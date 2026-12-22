import { Trans } from 'react-i18next';

import { SvgLogo } from '@actual-app/components/icons/logo';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { css, keyframes } from '@emotion/css';

import { AmbientBackground } from '#components/AmbientBackground';
import { ThemeStyle } from '#style';

/** Length of the launch animation, in milliseconds. */
export const SPLASH_MS = 2000;

const pop = keyframes({
  '0%': { opacity: 0, transform: 'scale(0.6)' },
  '60%': { opacity: 1, transform: 'scale(1.06)' },
  '100%': { opacity: 1, transform: 'scale(1)' },
});
const rise = keyframes({
  from: { opacity: 0, transform: 'translateY(10px)' },
  to: { opacity: 1, transform: 'translateY(0)' },
});
const leave = keyframes({
  from: { opacity: 1 },
  to: { opacity: 0 },
});

const screenClass = css({
  animation: `${leave} 300ms ease-in ${SPLASH_MS - 300}ms forwards`,
});
const logoClass = css({
  animation: `${pop} 700ms cubic-bezier(.2,.8,.2,1) both`,
  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
});
const nameClass = css({
  animation: `${rise} 500ms ease-out 450ms both`,
  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
});

/** The BudgX logo and name, shown for two seconds when the app opens. */
export function CloudSplash() {
  return (
    <View
      className={screenClass}
      aria-hidden
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        backgroundColor: `color-mix(in srgb, ${theme.pageBackground} 90%, ${theme.cardShadow})`,
      }}
    >
      <ThemeStyle />
      <AmbientBackground variant="launch" />
      <View
        className={logoClass}
        style={{
          zIndex: 1,
          width: 96,
          height: 96,
          borderRadius: 28,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.buttonPrimaryBackground,
        }}
      >
        <SvgLogo
          width={56}
          height={56}
          style={{ color: theme.buttonPrimaryText }}
        />
      </View>
      <Text
        className={nameClass}
        style={{
          zIndex: 1,
          fontSize: 32,
          fontWeight: 700,
          letterSpacing: '-0.03em',
          color: theme.pageText,
        }}
      >
        <Trans>BudgX</Trans>
      </Text>
    </View>
  );
}
