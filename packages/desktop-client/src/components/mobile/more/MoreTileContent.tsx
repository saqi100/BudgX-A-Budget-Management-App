import type { ReactNode } from 'react';

import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { LineIcon } from '#components/mobile/LineIcon';

type MoreTileContentProps = {
  /** Shapes of a line icon. */
  icon: ReactNode;
  label: string;
  hint?: string;
  /** Shown between the name and the hint, such as a balance. */
  children?: ReactNode;
};

/** The icon, name and small grey line inside a box. */
export function MoreTileContent({
  icon,
  label,
  hint,
  children,
}: MoreTileContentProps) {
  return (
    <>
      <View
        style={{
          alignItems: 'center',
          justifyContent: 'center',
          width: 44,
          height: 44,
          flexShrink: 0,
          borderRadius: 14,
          color: theme.pageTextLink,
          backgroundColor: theme.pillBackgroundLight,
        }}
      >
        <LineIcon size={22}>{icon}</LineIcon>
      </View>
      <View style={{ alignItems: 'center', gap: 3, maxWidth: '100%' }}>
        <Text
          style={{
            fontSize: 15,
            fontWeight: 700,
            lineHeight: 1.25,
            overflowWrap: 'anywhere',
          }}
        >
          {label}
        </Text>
        {children}
        {hint && (
          <Text
            style={{
              fontSize: 12.5,
              lineHeight: 1.35,
              color: theme.pageTextLight,
            }}
          >
            {hint}
          </Text>
        )}
      </View>
    </>
  );
}
