import type { SVGProps } from 'react';

/** A growing sprout: BudgX's icon for Savings & FIRE. */
export function SvgSprout(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      style={{ color: 'inherit', ...props.style }}
    >
      <path
        d="M12 22V12"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M12 14C6.8 14 3.5 10.9 3.5 5.5 8.7 5.5 12 8.6 12 14Z"
        fill="currentColor"
      />
      <path
        d="M12 11.5C12 6.4 15.1 2.5 20.5 2.5 20.5 7.6 17.4 11.5 12 11.5Z"
        fill="currentColor"
      />
    </svg>
  );
}
