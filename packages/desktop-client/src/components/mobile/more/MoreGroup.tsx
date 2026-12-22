import type { ReactNode } from 'react';

import { Text } from '@actual-app/components/text';
import { View } from '@actual-app/components/view';

type MoreGroupProps = {
  title: string;
  /** Shown on the right of the title, such as an add button. */
  action?: ReactNode;
  /** One card of rows instead of boxes, two in a row. */
  isList?: boolean;
  children: ReactNode;
};

/** A titled part of the More page. */
export function MoreGroup({
  title,
  action,
  isList = false,
  children,
}: MoreGroupProps) {
  return (
    <View>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          minHeight: 44,
          margin: '12px 0 4px',
        }}
      >
        <Text style={{ fontSize: 16, fontWeight: 800 }}>{title}</Text>
        {action}
      </View>
      <View
        className={isList ? 'fx-glass' : undefined}
        style={
          isList
            ? {
                padding: '4px 18px',
                borderRadius: 20,
              }
            : {
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gridAutoRows: '1fr',
                gap: 12,
              }
        }
      >
        {children}
      </View>
    </View>
  );
}
