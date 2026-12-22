import React from 'react';
import { Trans } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { SvgLogo } from '@actual-app/components/icons/logo';
import { Paragraph } from '@actual-app/components/paragraph';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { css, keyframes } from '@emotion/css';

import { createBudget } from '#budgetfiles/budgetfilesSlice';
import { useReducedMotion } from '#hooks/useReducedMotion';
import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';
import { detectRegion } from '#util/region';

const fadeInUp = keyframes({
  from: { opacity: 0, transform: 'translateY(12px)' },
  to: { opacity: 1, transform: 'translateY(0)' },
});

function entrance(delay: number) {
  return css({
    animationName: fadeInUp,
    animationDuration: '500ms',
    animationTimingFunction: 'ease-out',
    animationFillMode: 'backwards',
    animationDelay: `${delay}ms`,
  });
}

export function WelcomeScreen() {
  const dispatch = useDispatch();
  const { isNarrowWidth } = useResponsive();
  const isReducedMotion = useReducedMotion();

  const entranceClass = (delay: number) =>
    isReducedMotion ? undefined : entrance(delay);

  const buttonStyle = {
    fontSize: 16,
    fontWeight: 600,
    padding: '15px 16px',
    borderRadius: 14,
    flexShrink: 0,
    ...(isNarrowWidth && { minHeight: styles.mobileMinHeight }),
  };

  const chips = [
    <Trans key="rupee">₹ Rupee first</Trans>,
    <Trans key="lakh">1,00,000 lakh format</Trans>,
    <Trans key="private">Private</Trans>,
  ];

  return (
    <View
      style={{
        alignItems: 'stretch',
        gap: 18,
        width: '100%',
        maxWidth: 440,
        minHeight: isNarrowWidth ? '100%' : undefined,
        fontSize: 15,
        maxHeight: '100%',
        overflowY: 'auto',
        padding: '40px 8px 0',
        // Keep the last line clear of the absolutely-positioned
        // server bar at the bottom of the screen.
        paddingBottom: 'calc(45px + env(safe-area-inset-bottom))',
      }}
    >
      <View
        className={entranceClass(0)}
        style={{ alignItems: 'flex-start', gap: 8, flexShrink: 0 }}
      >
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: 16,
            backgroundColor: theme.buttonPrimaryBackground,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <SvgLogo
            width={34}
            height={34}
            style={{ color: theme.buttonPrimaryText }}
          />
        </View>
        <Text style={{ fontWeight: 600, fontSize: 15 }}>
          <Trans>BudgX</Trans>
        </Text>
      </View>

      <View
        className={entranceClass(150)}
        style={{ gap: 12, flexShrink: 0, marginTop: isNarrowWidth ? 20 : 4 }}
      >
        <Text
          style={{
            fontSize: isNarrowWidth ? 34 : 32,
            fontWeight: 700,
            letterSpacing: '-0.035em',
            lineHeight: 1.08,
          }}
        >
          <Trans>A smart app for budgeting and managing your finances</Trans>
        </Text>
        <Paragraph
          style={{
            color: theme.pageTextLight,
            fontSize: 14,
            lineHeight: 1.5,
            marginBottom: 0,
          }}
        >
          <Trans>
            Give each rupee a job, track your cards, loans and accounts, and
            watch your savings grow. Your data is private to your account.
          </Trans>
        </Paragraph>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {chips.map(chip => (
            <Text
              key={chip.key}
              style={{
                fontSize: 11,
                fontWeight: 500,
                padding: '4px 10px',
                borderRadius: 999,
                border: `1px solid ${theme.tableBorder}`,
                color: theme.pageTextLight,
              }}
            >
              {chip}
            </Text>
          ))}
        </View>
      </View>

      {isNarrowWidth && <View style={{ flex: 1, minHeight: 20 }} />}

      <View
        className={entranceClass(300)}
        style={{ width: '100%', gap: 10, flexShrink: 0, marginTop: 10 }}
      >
        <Text style={{ fontSize: 15, fontWeight: 600 }}>
          <Trans>Start with example data?</Trans>
        </Text>
        <Paragraph
          style={{ color: theme.pageTextLight, fontSize: 13, marginBottom: 0 }}
        >
          <Trans>
            Example data fills the app with sample accounts, bills and spending
            for your region and currency, so you can explore. The numbers are
            not real. Choose Start empty to begin with zero.
          </Trans>
        </Paragraph>
        <Button
          variant="primary"
          autoFocus={!isNarrowWidth}
          style={buttonStyle}
          onPress={() =>
            dispatch(
              createBudget({
                testMode: true,
                demoRegion: detectRegion() ?? undefined,
              }),
            )
          }
        >
          <Trans>Yes, show example data</Trans>
        </Button>
        <Button
          variant="normal"
          style={buttonStyle}
          onPress={() => dispatch(createBudget({}))}
        >
          <Trans>Start empty</Trans>
        </Button>
        <Button
          variant="bare"
          style={{ color: theme.pageTextSubdued, fontSize: 13 }}
          onPress={() => dispatch(pushModal({ modal: { name: 'import' } }))}
        >
          <Trans>Coming from another app? Import my budget</Trans>
        </Button>
      </View>
    </View>
  );
}
