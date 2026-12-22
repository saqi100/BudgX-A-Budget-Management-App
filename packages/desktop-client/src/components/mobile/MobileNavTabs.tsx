import React, { useCallback, useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';
import { animated, config, useSpring } from 'react-spring';

import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { styles } from '@actual-app/components/styles';
import { theme } from '@actual-app/components/theme';

import { LineIcon } from '#components/mobile/LineIcon';
import { useIsTestEnv } from '#hooks/useIsTestEnv';
import { useMobileViewMode } from '#hooks/useMobileViewMode';
import { useScrollListener } from '#hooks/useScrollListener';
import { setNotificationInset } from '#notifications/notificationsSlice';
import { useDispatch } from '#redux';
import { markSlide } from '#style/rowMotion';

const BAR_HEIGHT = 70;
const ADD_SIZE = 56;
const ADD_GAP = 14;
// Far enough to leave the screen on phones with a home indicator too.
const HIDDEN_Y = BAR_HEIGHT + 60;
// Messages sit above the floating add button.
const NOTIFICATION_GAP = ADD_GAP + ADD_SIZE + 12;

/** Room the bar and the floating add button take at the bottom. */
export const MOBILE_NAV_HEIGHT = BAR_HEIGHT + ADD_GAP + ADD_SIZE;

export function MobileNavTabs() {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();
  const isTestEnv = useIsTestEnv();
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  const [isHidden, setIsHidden] = useState(false);

  const [{ y }, api] = useSpring(() => ({ from: { y: 0 } }), []);

  const show = useCallback(() => {
    setIsHidden(false);
    void api.start({
      to: { y: 0 },
      immediate: isTestEnv,
      config: config.stiff,
    });
  }, [api, isTestEnv]);

  const hide = useCallback(() => {
    setIsHidden(true);
    void api.start({
      to: { y: HIDDEN_Y },
      immediate: isTestEnv,
      config: config.stiff,
    });
  }, [api, isTestEnv]);

  // The same route element serves every settings page (/settings/*), so the
  // navbar isn't remounted when navigating between them. Reset it on every
  // route change so a navbar hidden by scrolling doesn't stay hidden.
  useEffect(() => {
    show();
  }, [pathname, show]);

  useEffect(() => {
    if (!isNarrowWidth) {
      return;
    }

    dispatch(
      setNotificationInset({
        inset: {
          bottom: (isHidden ? 0 : BAR_HEIGHT) + NOTIFICATION_GAP,
        },
      }),
    );

    return () => {
      dispatch(setNotificationInset(null));
    };
  }, [dispatch, isNarrowWidth, isHidden]);

  useScrollListener(
    useCallback(
      ({ isScrolling, hasScrolledToEnd }) => {
        if (isScrolling('down') && !hasScrolledToEnd('up')) {
          hide();
        } else if (isScrolling('up') && !hasScrolledToEnd('down')) {
          show();
        }
      },
      [hide, show],
    ),
  );

  const { isModuleEnabled } = useMobileViewMode();
  const tabs = [
    {
      name: t('Home'),
      path: '/home',
      icon: (
        <>
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5 9.5V21h14V9.5" />
        </>
      ),
    },
    {
      name: t('Activity'),
      path: '/activity',
      icon: <path d="M4 6h16M4 12h16M4 18h10" />,
    },
    {
      name: t('Budget'),
      path: '/budget',
      icon: (
        <>
          <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H18v3" />
          <path d="M3 7.5V17a3 3 0 0 0 3 3h15V8H5.5M17 14h.01" />
        </>
      ),
    },
    ...(isModuleEnabled('reports')
      ? [
          {
            name: t('Insights'),
            path: '/reports',
            icon: <path d="M3 20V10M9 20V4M15 20v-8M21 20H1" />,
          },
        ]
      : []),
    {
      name: t('More'),
      path: '/more',
      icon: <path strokeWidth={4} d="M5 12h.01M12 12h.01M19 12h.01" />,
    },
  ];

  const activeIndex = tabs.findIndex(tab => pathname.startsWith(tab.path));
  const slideTo = (index: number) => {
    if (activeIndex !== -1 && index !== activeIndex) {
      markSlide(index > activeIndex ? 'forward' : 'back');
    }
  };

  if (!isNarrowWidth) {
    return null;
  }

  return (
    <>
      <animated.nav
        aria-label={t('Main')}
        data-navbar-state={isHidden ? 'hidden' : 'default'}
        style={{
          y,
          position: 'fixed',
          zIndex: 100,
          left: 0,
          right: 0,
          bottom: 0,
          boxSizing: 'border-box',
          height: `calc(${BAR_HEIGHT}px + env(safe-area-inset-bottom))`,
          display: 'grid',
          gridTemplateColumns: `repeat(${tabs.length}, 1fr)`,
          alignItems: 'center',
          padding:
            '4px calc(10px + env(safe-area-inset-right)) env(safe-area-inset-bottom) calc(10px + env(safe-area-inset-left))',
          borderTop: `1px solid ${theme.tableBorder}`,
          backgroundColor: `color-mix(in srgb, ${theme.mobileNavBackground} 94%, transparent)`,
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
        }}
      >
        <TabPill index={activeIndex} count={tabs.length} />
        {tabs.map((tab, i) => (
          <NavTab key={tab.path} {...tab} onPress={() => slideTo(i)} />
        ))}
      </animated.nav>
      <animated.div
        style={{
          // Drops into the bar's place when the bar slides away.
          y: y.to(value => Math.min(value, BAR_HEIGHT)),
          position: 'fixed',
          zIndex: 101,
          right: 'calc(18px + env(safe-area-inset-right))',
          bottom: `calc(${BAR_HEIGHT + ADD_GAP}px + env(safe-area-inset-bottom))`,
        }}
      >
        <AddButton label={t('Add money in or out')} />
      </animated.div>
    </>
  );
}

type NavTabProps = {
  name: string;
  path: string;
  icon: ReactNode;
  onPress: () => void;
};

const tabStyle: CSSProperties = {
  ...styles.noTapHighlight,
  minWidth: 0,
  minHeight: 52,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 3,
  fontSize: 11.5,
  fontWeight: 700,
  textDecoration: 'none',
  userSelect: 'none',
  whiteSpace: 'nowrap',
};

function NavTab({ name, path, icon, onPress }: NavTabProps) {
  return (
    <NavLink
      to={path}
      onClick={onPress}
      aria-label={name}
      className="fx-press"
      style={({ isActive }) => ({
        ...tabStyle,
        color: isActive ? theme.mobileNavItemSelected : theme.mobileNavItem,
      })}
    >
      {({ isActive }) => (
        <>
          <span
            key={String(isActive)}
            className={isActive ? 'fx-icon-pop' : undefined}
            style={{ display: 'flex', position: 'relative' }}
          >
            <LineIcon size={23} strokeWidth={2.2}>
              {icon}
            </LineIcon>
          </span>
          {name}
        </>
      )}
    </NavLink>
  );
}

/** The highlight behind the open tab's icon. It glides to the next one. */
function TabPill({ index, count }: { index: number; count: number }) {
  return (
    <span
      aria-hidden
      style={{
        position: 'absolute',
        top: 9,
        left: 'calc(10px + env(safe-area-inset-left))',
        width: `calc((100% - 20px - env(safe-area-inset-left) - env(safe-area-inset-right)) / ${count})`,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        opacity: index === -1 ? 0 : 1,
        transform: `translateX(${Math.max(index, 0) * 100}%)`,
        transition: 'transform .28s var(--fx-ease), opacity .2s ease',
      }}
    >
      <span
        style={{
          width: 54,
          height: 31,
          borderRadius: 16,
          backgroundColor: theme.accentSubtle,
        }}
      />
    </span>
  );
}

/** The round button floating above the right end of the bar. */
function AddButton({ label }: { label: string }) {
  return (
    <NavLink
      to="/add"
      aria-label={label}
      className="fx-press fx-add-press"
      style={{
        ...styles.noTapHighlight,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: ADD_SIZE,
        height: ADD_SIZE,
        borderRadius: ADD_SIZE / 2,
        backgroundColor: theme.buttonPrimaryBackground,
        color: theme.buttonPrimaryText,
        boxShadow: `0 12px 24px color-mix(in srgb, ${theme.buttonPrimaryBackground} 35%, transparent)`,
      }}
    >
      <LineIcon size={26} strokeWidth={2.6}>
        <path d="M12 5v14M5 12h14" />
      </LineIcon>
    </NavLink>
  );
}
