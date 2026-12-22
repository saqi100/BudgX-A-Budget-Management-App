import type { ReactNode } from 'react';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { useNavigate } from '#hooks/useNavigate';

type HomeSectionProps = {
  title: ReactNode;
  link?: { label: string; to: string };
  children: ReactNode;
};

/** A heading, with an optional link on its right, above plain rows. */
export function HomeSection({ title, link, children }: HomeSectionProps) {
  const navigate = useNavigate();
  return (
    <View>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          minHeight: 44,
          margin: '16px 0 4px',
        }}
      >
        <Text style={{ fontWeight: 800, fontSize: 16 }}>{title}</Text>
        {link && (
          <Button
            variant="bare"
            onPress={() => navigate(link.to)}
            style={{
              minHeight: 44,
              padding: '0 4px',
              color: theme.pageTextLink,
              fontSize: 13.5,
              fontWeight: 700,
            }}
          >
            {link.label}
          </Button>
        )}
      </View>
      {children}
    </View>
  );
}
