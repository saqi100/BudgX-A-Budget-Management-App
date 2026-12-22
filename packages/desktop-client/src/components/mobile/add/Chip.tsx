import type { ReactNode } from 'react';

import { styles } from '@actual-app/components/styles';
import { theme } from '@actual-app/components/theme';

type ChipProps = {
  isSelected: boolean;
  onPress: () => void;
  icon?: ReactNode;
  children: ReactNode;
};

/** A rounded choice button for categories and accounts. */
export function Chip({ isSelected, onPress, icon, children }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      className="fx-press fx-chip"
      onClick={onPress}
      style={{
        ...styles.noTapHighlight,
        display: 'flex',
        alignItems: 'center',
        gap: 7,
        minHeight: 44,
        padding: '7px 13px',
        borderRadius: 22,
        fontFamily: 'inherit',
        fontSize: 13.5,
        fontWeight: 700,
        cursor: 'pointer',
        border: `1.5px solid ${isSelected ? theme.accent : theme.tableBorder}`,
        backgroundColor: isSelected ? theme.accentSubtle : theme.cardBackground,
        color: isSelected ? theme.accentSubtleText : theme.pageText,
      }}
    >
      {icon}
      {children}
    </button>
  );
}
