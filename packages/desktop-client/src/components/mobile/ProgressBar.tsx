import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

type ProgressBarProps = {
  /** How much is filled, from 0 to 1. */
  value: number;
  color: string;
  trackColor?: string;
  height?: number;
};

/** A rounded bar that slides to its value on entry and after a change. */
export function ProgressBar({
  value,
  color,
  trackColor = theme.pillBackgroundLight,
  height = 7,
}: ProgressBarProps) {
  return (
    <View
      style={{
        height,
        borderRadius: height,
        overflow: 'hidden',
        backgroundColor: trackColor,
      }}
    >
      <View
        className="fx-fill"
        style={{
          height: '100%',
          borderRadius: height,
          backgroundColor: color,
          transform: `translateX(${Math.round(value * 100) - 100}%)`,
        }}
      />
    </View>
  );
}
