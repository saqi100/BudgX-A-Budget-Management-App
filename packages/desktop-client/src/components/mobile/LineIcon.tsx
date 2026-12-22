import type { ReactNode } from 'react';

type LineIconProps = {
  size?: number;
  strokeWidth?: number;
  /** Shapes drawn on a 24 by 24 grid. */
  children: ReactNode;
};

/** An outline icon that takes the color of the text around it. */
export function LineIcon({
  size = 22,
  strokeWidth = 2.1,
  children,
}: LineIconProps) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      {children}
    </svg>
  );
}
