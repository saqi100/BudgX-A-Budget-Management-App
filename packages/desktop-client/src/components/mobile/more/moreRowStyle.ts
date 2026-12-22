import type { CSSProperties } from 'react';

import { theme } from '@actual-app/components/theme';

/** A line inside a card on the More page. */
export const moreRowStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'flex-start',
  gap: 13,
  width: '100%',
  minHeight: 60,
  padding: '12px 0',
  textAlign: 'left',
  borderRadius: 0,
  border: 0,
  borderBottom: `1px solid ${theme.tableBorder}`,
};
