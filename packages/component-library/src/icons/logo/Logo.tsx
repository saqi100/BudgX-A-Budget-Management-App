import * as React from 'react';
import type { SVGProps } from 'react';
export const SvgLogo = (props: SVGProps<SVGSVGElement>) => (
  <svg
    {...props}
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 32 32"
    style={{
      color: 'inherit',
      ...props.style,
    }}
  >
    <path
      stroke="currentColor"
      strokeWidth={3.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M7 6.5H18.25C21.3 6.5 23.5 8.6 23.5 11.25C23.5 13.9 21.3 16 18.25 16H13M13 6.5V25.5M7 11.25H13M13 16H19.5C22.8 16 25.25 18.1 25.25 20.75C25.25 23.4 22.8 25.5 19.5 25.5H13"
    />
  </svg>
);
