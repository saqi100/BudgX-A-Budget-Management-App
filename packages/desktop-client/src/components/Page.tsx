import React, { createContext, useContext, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useInRouterContext } from 'react-router';

import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { AmbientBackground } from '#components/AmbientBackground';
import { TabHeaderButtons } from '#components/mobile/TabHeaderButtons';
import { pageEntryClass } from '#style/rowMotion';

const HEADER_HEIGHT = 50;
const LARGE_HEADER_HEIGHT = 78;

type PageHeaderProps = {
  title: ReactNode;
  style?: CSSProperties;
};

export const pageTitleStyle = {
  fontSize: 25,
  fontWeight: 500,
} satisfies CSSProperties;

export function PageHeader({ title, style }: PageHeaderProps) {
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'flex-start',
        alignItems: 'center',
        marginLeft: 20,
        ...style,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          ...pageTitleStyle,
        }}
      >
        {typeof title === 'string' ? <Text>{title}</Text> : title}
      </View>
    </View>
  );
}

type MobilePageHeaderProps = {
  title: ReactNode;
  /** A small grey line under the title of a tab's page. */
  subtitle?: ReactNode;
  style?: CSSProperties;
  leftContent?: ReactNode;
  rightContent?: ReactNode;
};

export function MobilePageHeader({
  title,
  subtitle,
  style,
  leftContent,
  rightContent,
}: MobilePageHeaderProps) {
  const isInRouter = useInRouterContext();
  // Top-level pages (nothing on the left, such as a back button) get a large
  // title on the left; inner pages keep a small centred title.
  const isLargeTitle = leftContent == null;
  return (
    <View
      style={{
        alignItems: 'center',
        flexDirection: 'row',
        flexShrink: 0,
        // Extend under the status bar / notch (non-zero only in the native
        // mobile app, where the web view covers the whole screen).
        height: `calc(${isLargeTitle ? LARGE_HEADER_HEIGHT : HEADER_HEIGHT}px + env(safe-area-inset-top))`,
        paddingTop: 'env(safe-area-inset-top)',
        color: theme.mobileHeaderText,
        '& button[data-pressed]': {
          // oxlint-disable-next-line actual/theme-token-roles
          backgroundColor: theme.mobileHeaderTextHover,
        },
        ...style,
      }}
    >
      {!isLargeTitle && (
        <View
          style={{
            flexBasis: '25%',
            justifyContent: 'flex-start',
            flexDirection: 'row',
          }}
        >
          {leftContent}
        </View>
      )}
      {isLargeTitle ? (
        <View
          key={typeof title === 'string' ? title : undefined}
          className="fx-fade-in"
          style={{ flex: 1, minWidth: 0, paddingLeft: 20 }}
        >
          <h1
            style={{
              margin: 0,
              fontSize: 21,
              fontWeight: 800,
              letterSpacing: '-0.01em',
              overflow: 'hidden',
              whiteSpace: 'nowrap',
              textOverflow: 'ellipsis',
            }}
          >
            {title}
          </h1>
          {subtitle && (
            <Text
              style={{
                marginTop: 2,
                fontSize: 13,
                color: theme.pageTextLight,
                overflow: 'hidden',
                whiteSpace: 'nowrap',
                textOverflow: 'ellipsis',
              }}
            >
              {subtitle}
            </Text>
          )}
        </View>
      ) : (
        <h1
          key={typeof title === 'string' ? title : undefined}
          className="fx-fade-in"
          style={{
            textAlign: 'center',
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'row',
            flexBasis: '50%',
            fontSize: 17,
            fontWeight: 700,
            overflowY: 'auto',
            display: 'flex',
            margin: 0,
            padding: 0,
          }}
        >
          {title}
        </h1>
      )}
      <View
        style={{
          flexBasis: isLargeTitle ? undefined : '25%',
          flexShrink: 0,
          justifyContent: 'flex-end',
          alignItems: 'center',
          flexDirection: 'row',
          paddingRight: isLargeTitle ? 20 : 0,
        }}
      >
        {rightContent}
        {isInRouter && <TabHeaderButtons />}
      </View>
    </View>
  );
}

// On mobile the page header element stays mounted while navigating between
// pages so its background doesn't flash while the next page renders. Pages
// render their header into a single persistent `<MobilePageHeaderSlot />`
// (rendered by the app shell) through a portal. Without a provider (e.g. in
// tests or storybook) the header is rendered inline instead.
const MobilePageHeaderSlotContext = createContext<HTMLElement | null>(null);
const MobilePageHeaderSlotRefContext = createContext<
  ((element: HTMLElement | null) => void) | null
>(null);

export function MobilePageHeaderProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <MobilePageHeaderSlotRefContext.Provider value={setSlot}>
      <MobilePageHeaderSlotContext.Provider value={slot}>
        {children}
      </MobilePageHeaderSlotContext.Provider>
    </MobilePageHeaderSlotRefContext.Provider>
  );
}

type MobilePageHeaderSlotProps = {
  style?: CSSProperties;
};

export function MobilePageHeaderSlot({ style }: MobilePageHeaderSlotProps) {
  const slotRef = useContext(MobilePageHeaderSlotRefContext);
  return (
    <View
      ref={slotRef ?? undefined}
      style={{
        flexShrink: 0,
        minHeight: `calc(${HEADER_HEIGHT}px + env(safe-area-inset-top))`,
        // Above the moving background, which shows through.
        position: 'relative',
        ...style,
      }}
    />
  );
}

type PageProps = {
  header: ReactNode;
  style?: CSSProperties;
  padding?: number;
  children: ReactNode;
  footer?: ReactNode;
};

export function Page({ header, style, padding, children, footer }: PageProps) {
  const { isNarrowWidth } = useResponsive();
  const mobileHeaderSlot = useContext(MobilePageHeaderSlotContext);
  // The app shell draws one background behind the header and every page.
  const isInShell = useContext(MobilePageHeaderSlotRefContext) != null;
  const childrenPadding = padding != null ? padding : isNarrowWidth ? 10 : 20;

  const headerToRender =
    typeof header === 'string' ? (
      isNarrowWidth ? (
        <MobilePageHeader title={header} />
      ) : (
        <PageHeader title={header} />
      )
    ) : (
      header
    );

  // Chosen once, when the page opens: a tab tap decides the direction.
  const [entryClass] = useState(pageEntryClass);
  const main = (
    <View
      role="main"
      className={isNarrowWidth ? entryClass : 'fx-page-in'}
      style={{
        flex: 1,
        overflowY: isNarrowWidth ? 'auto' : undefined,
        padding: `0 ${childrenPadding}px`,
        position: 'relative',
        zIndex: 1,
      }}
    >
      {children}
    </View>
  );

  if (isNarrowWidth) {
    return (
      <View
        style={{
          flex: 1,
          position: 'relative',
          overflowX: 'clip',
          backgroundColor: isInShell
            ? 'transparent'
            : theme.mobilePageBackground,
          ...style,
        }}
      >
        {!isInShell && <AmbientBackground />}
        {mobileHeaderSlot
          ? createPortal(headerToRender, mobileHeaderSlot)
          : headerToRender}
        {main}
        {footer}
      </View>
    );
  }

  return (
    <View
      style={{
        ...styles.page,
        flex: 1,
        position: 'relative',
        backgroundColor: theme.pageBackground,
        ...style,
      }}
    >
      <AmbientBackground />
      <View style={{ position: 'relative', zIndex: 1 }}>{headerToRender}</View>
      {main}
      {footer}
    </View>
  );
}
