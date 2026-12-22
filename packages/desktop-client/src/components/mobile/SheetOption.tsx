import type { ReactNode } from 'react';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

type SheetOptionProps = {
  icon?: ReactNode;
  label: string;
  hint: ReactNode;
  onPress: () => void;
};

/** One large choice in a bottom sheet. */
export function SheetOption({ icon, label, hint, onPress }: SheetOptionProps) {
  return (
    <Button
      variant="bare"
      onPress={onPress}
      style={{
        display: 'flex',
        flexDirection: 'row',
        justifyContent: 'flex-start',
        alignItems: 'center',
        gap: 13,
        width: '100%',
        minHeight: 68,
        marginTop: 10,
        padding: '12px 16px',
        textAlign: 'left',
        whiteSpace: 'normal',
        borderRadius: 18,
        border: `1px solid ${theme.tableBorder}`,
        backgroundColor: theme.cardBackground,
      }}
    >
      {icon}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontSize: 15, fontWeight: 800 }}>{label}</Text>
        <Text
          style={{
            marginTop: 2,
            fontSize: 13,
            lineHeight: 1.4,
            color: theme.pageTextLight,
          }}
        >
          {hint}
        </Text>
      </View>
    </Button>
  );
}
