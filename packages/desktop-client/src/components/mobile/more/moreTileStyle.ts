import type { CSSProperties } from 'react';

import { theme } from '@actual-app/components/theme';

/** A box on the More page: icon on top, two in a row. */
export const moreTileStyle = {
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'flex-start',
  gap: 10,
  width: '100%',
  height: '100%',
  minHeight: 140,
  padding: '22px 10px 18px',
  borderRadius: 26,
  whiteSpace: 'normal',
  textAlign: 'center',
  color: theme.pageText,
} satisfies CSSProperties;
