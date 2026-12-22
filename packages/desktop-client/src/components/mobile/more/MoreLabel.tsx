import type { ReactNode } from 'react';

import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

/** The name and small grey line on the left of a row. */
export function MoreLabel({
  label,
  hint,
}: {
  label: string;
  hint?: ReactNode;
}) {
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={{ fontSize: 15, fontWeight: 700 }}>{label}</Text>
      {hint && (
        <Text
          style={{ marginTop: 2, fontSize: 12.5, color: theme.pageTextLight }}
        >
          {hint}
        </Text>
      )}
    </View>
  );
}
