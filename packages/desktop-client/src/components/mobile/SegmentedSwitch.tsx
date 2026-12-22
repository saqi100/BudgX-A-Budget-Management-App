import type { ReactNode } from 'react';

import { styles } from '@actual-app/components/styles';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

type SegmentedSwitchProps<T extends string> = {
  'aria-label': string;
  options: ReadonlyArray<{ id: T; label: ReactNode }>;
  value: T;
  onChange: (id: T) => void;
};

/** A pill of equal-width choices, big enough to tap with a thumb. */
export function SegmentedSwitch<T extends string>({
  'aria-label': ariaLabel,
  options,
  value,
  onChange,
}: SegmentedSwitchProps<T>) {
  const count = options.length;
  const selectedIndex = options.findIndex(option => option.id === value);
  return (
    <View
      role="tablist"
      aria-label={ariaLabel}
      style={{
        position: 'relative',
        flexDirection: 'row',
        gap: 4,
        padding: 4,
        borderRadius: 14,
        backgroundColor: theme.pillBackgroundLight,
      }}
    >
      <span
        aria-hidden
        style={{
          position: 'absolute',
          top: 4,
          bottom: 4,
          left: 4,
          width: `calc((100% - ${8 + 4 * (count - 1)}px) / ${count})`,
          borderRadius: 11,
          backgroundColor: theme.cardBackground,
          boxShadow: `0 1px 3px color-mix(in srgb, ${theme.cardShadow} 25%, transparent)`,
          transform: `translateX(calc(${selectedIndex} * (100% + 4px)))`,
          transition: 'transform .24s var(--fx-ease)',
        }}
      />
      {options.map(option => {
        const isSelected = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => onChange(option.id)}
            style={{
              ...styles.noTapHighlight,
              position: 'relative',
              flex: '1 1 0',
              minHeight: 44,
              border: 0,
              borderRadius: 11,
              fontFamily: 'inherit',
              fontSize: 15,
              fontWeight: 800,
              cursor: 'pointer',
              color: isSelected ? theme.pageText : theme.pageTextSubdued,
              backgroundColor: 'transparent',
              transition: 'color .2s ease',
            }}
          >
            {option.label}
          </button>
        );
      })}
    </View>
  );
}
