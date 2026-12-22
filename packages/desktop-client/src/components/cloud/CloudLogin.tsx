import React, { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button, ButtonWithLoading } from '@actual-app/components/button';
import { BigInput } from '@actual-app/components/input';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { supabase } from '#cloud';
import { AmbientBackground } from '#components/AmbientBackground';
import { ThemeStyle } from '#style';

type CloudLoginProps = {
  /** 'either' logs in or creates the account, whichever applies. */
  mode: 'signup' | 'login' | 'either';
  onBack?: () => void;
};

/** Email sign-in with a 6-digit code or link, for new or existing accounts. */
export function CloudLogin({ mode, onBack }: CloudLoginProps) {
  // Sign up and 'either' may create the account, so they state the age limit.
  const isSignUp = mode !== 'login';
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode() {
    setLoading(true);
    setError(null);
    const { error } = await supabase!.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: window.location.origin,
        shouldCreateUser: isSignUp,
      },
    });
    setLoading(false);
    if (error) {
      setError(
        !isSignUp && /signups? not allowed/i.test(error.message)
          ? t('There is no account with this email yet. Go back and sign up.')
          : error.message,
      );
    } else {
      setCodeSent(true);
    }
  }

  async function verify() {
    setLoading(true);
    setError(null);
    const { error } = await supabase!.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: 'email',
    });
    setLoading(false);
    if (error) {
      setError(error.message);
    }
  }

  return (
    <View
      style={{
        minHeight: '100vh',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        position: 'relative',
        backgroundColor: theme.pageBackground,
        color: theme.pageText,
      }}
    >
      <ThemeStyle />
      <AmbientBackground />
      <View style={{ width: '100%', maxWidth: 380, gap: 14, zIndex: 1 }}>
        {onBack && (
          <Button
            variant="bare"
            onPress={onBack}
            style={{ alignSelf: 'flex-start', minHeight: 44, padding: 0 }}
          >
            <Trans>‹ Back</Trans>
          </Button>
        )}
        <Text style={{ fontSize: 28, fontWeight: 700 }}>
          {mode === 'signup' ? (
            <Trans>Create your account</Trans>
          ) : mode === 'login' ? (
            <Trans>Log in</Trans>
          ) : (
            <Trans>Log in or sign up</Trans>
          )}
        </Text>
        {!codeSent ? (
          <>
            <Text style={{ color: theme.pageTextLight }}>
              {isSignUp ? (
                <Trans>
                  Enter your email and we'll send you a code to create your
                  account. Your budget is stored privately for your account
                  only. By continuing you confirm you are 18 or older.
                </Trans>
              ) : (
                <Trans>
                  Enter your email and we'll send you a sign-in code.
                </Trans>
              )}
            </Text>
            <BigInput
              autoFocus
              type="email"
              autoComplete="email"
              placeholder={t('Email')}
              value={email}
              onChangeValue={setEmail}
              onEnter={sendCode}
            />
            <ButtonWithLoading
              variant="primary"
              isLoading={loading}
              isDisabled={!email.includes('@')}
              onPress={sendCode}
            >
              <Trans>Email me a code</Trans>
            </ButtonWithLoading>
          </>
        ) : (
          <>
            <Text style={{ color: theme.pageTextLight }}>
              <Trans>
                We sent an email to {{ email }}. Enter the code from it here, or
                open the link in it on this device.
              </Trans>
            </Text>
            <BigInput
              autoFocus
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder={t('Code')}
              value={code}
              onChangeValue={setCode}
              onEnter={verify}
            />
            <ButtonWithLoading
              variant="primary"
              isLoading={loading}
              isDisabled={code.trim().length < 6}
              onPress={verify}
            >
              <Trans>Sign in</Trans>
            </ButtonWithLoading>
            <Button
              variant="bare"
              onPress={() => {
                setCodeSent(false);
                setCode('');
              }}
            >
              <Trans>Use a different email</Trans>
            </Button>
          </>
        )}
        {error && <Text style={{ color: theme.errorText }}>{error}</Text>}
      </View>
    </View>
  );
}
