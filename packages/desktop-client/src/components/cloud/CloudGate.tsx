import React, { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

import { View } from '@actual-app/components/view';
import type { Session } from '@supabase/supabase-js';

import { isGuest, startGuest, supabase } from '#cloud';

import { CloudLogin } from './CloudLogin';
import { CloudSplash, SPLASH_MS } from './CloudSplash';
import { CloudWelcome } from './CloudWelcome';
import { GuestBanner } from './GuestBanner';

type Screen = 'welcome' | 'signup' | 'login';

/**
 * The BudgX launch animation, then the app for someone signed in or using it
 * without an account, and the welcome screen for everyone else.
 */
export function CloudGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>();
  const [isGuestMode, setIsGuestMode] = useState(isGuest);
  const [screen, setScreen] = useState<Screen>('welcome');
  const [isGuestLoggingIn, setIsGuestLoggingIn] = useState(false);
  const [isSplashDone, setIsSplashDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSplashDone(true), SPLASH_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    void supabase!.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });
    const { data } = supabase!.auth.onAuthStateChange((event, s) => {
      // A guest just logged in: start over so their data joins the account.
      if (event === 'SIGNED_IN' && isGuest()) {
        window.location.reload();
        return;
      }
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const splash = !isSplashDone && <CloudSplash />;

  if (session === undefined) {
    return splash || null;
  }

  if (session) {
    return (
      <>
        {children}
        {splash}
      </>
    );
  }

  if (isGuestMode) {
    // The app stays mounted under the login screen, so going back keeps it.
    return (
      <View style={{ height: '100%', minHeight: 0 }}>
        <GuestBanner onLogIn={() => setIsGuestLoggingIn(true)} />
        <View style={{ flex: 1, minHeight: 0 }}>{children}</View>
        {isGuestLoggingIn && (
          <View
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9000,
              overflowY: 'auto',
            }}
          >
            <CloudLogin
              mode="either"
              onBack={() => setIsGuestLoggingIn(false)}
            />
          </View>
        )}
        {splash}
      </View>
    );
  }

  if (splash) {
    return splash;
  }

  if (screen !== 'welcome') {
    return <CloudLogin mode={screen} onBack={() => setScreen('welcome')} />;
  }

  return (
    <CloudWelcome
      onSignUp={() => setScreen('signup')}
      onLogIn={() => setScreen('login')}
      onStartGuest={options => {
        startGuest(options);
        setIsGuestMode(true);
      }}
    />
  );
}
