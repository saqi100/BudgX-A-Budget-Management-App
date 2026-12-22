import type { ReactNode } from 'react';

import { theme } from '@actual-app/components/theme';

type CategoryLook = {
  /** The icon and the progress bar. */
  color: string;
  /** The tile behind the icon. */
  tile: string;
  icon: ReactNode;
};

const green = { color: theme.categoryGreen, tile: theme.categoryGreenPale };
const orange = { color: theme.categoryOrange, tile: theme.categoryOrangePale };
const blue = { color: theme.categoryBlue, tile: theme.categoryBluePale };
const purple = { color: theme.categoryPurple, tile: theme.categoryPurplePale };
const pink = { color: theme.categoryPink, tile: theme.categoryPinkPale };
const amber = { color: theme.categoryAmber, tile: theme.categoryAmberPale };
const teal = { color: theme.categoryTeal, tile: theme.categoryTealPale };
const ALL_COLORS = [blue, purple, pink, amber, teal, green, orange];

const home = (
  <>
    <path d="M3 10.5 12 3l9 7.5" />
    <path d="M5 9.5V21h14V9.5" />
    <path d="M9.5 21v-6h5v6" />
  </>
);
const cash = (
  <>
    <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
    <circle cx="12" cy="12" r="3" />
  </>
);
const heart = (
  <path d="M12 20.5C6 16.5 3 13.3 3 9.6A4.6 4.6 0 0 1 12 6a4.6 4.6 0 0 1 9 3.6c0 3.7-3 6.9-9 10.9Z" />
);
const cart = (
  <>
    <circle cx="9" cy="20" r="1.6" />
    <circle cx="17" cy="20" r="1.6" />
    <path d="M2 3h3l2.6 12.5a1.5 1.5 0 0 0 1.5 1.2h7.9a1.5 1.5 0 0 0 1.5-1.2L20.5 7H6" />
  </>
);
const cutlery = (
  <path d="M6 2v8M3.5 2v4a2.5 2.5 0 0 0 5 0V2M6 10v12M17 2c-1.7 1.2-2.5 3.4-2.5 6 0 2.3 1 3.6 2.5 3.6V22M17 2v9.6" />
);
const bag = (
  <>
    <path d="M5 8h14l-1.2 12.2a1.8 1.8 0 0 1-1.8 1.6H8a1.8 1.8 0 0 1-1.8-1.6L5 8Z" />
    <path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10" />
  </>
);
const car = (
  <>
    <path d="M4 16 5.6 8.5A2 2 0 0 1 7.6 7h8.8a2 2 0 0 1 2 1.5L20 16" />
    <path d="M3 16h18v4h-2.5M3 20h2.5M8 20h8" />
  </>
);
const ticket = (
  <>
    <path d="M3 9V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6Z" />
    <path d="M13 5v2M13 11v2M13 17v2" />
  </>
);
const bolt = <path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12L13 2Z" />;
const phone = (
  <>
    <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
    <path d="M11 18.2h2" />
  </>
);
const gift = (
  <>
    <path d="M4 11h16v10H4zM2.5 7h19v4h-19zM12 7v14" />
    <path d="M12 7C9.5 7 7 6 7 4.3 7 1.8 11 2 12 7Zm0 0c2.5 0 5-1 5-2.7C17 1.8 13 2 12 7Z" />
  </>
);
const tag = (
  <>
    <path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Z" />
    <circle cx="7.8" cy="7.8" r="1" />
  </>
);

// ponytail: keyword match on the category name; a per-category icon setting
// can replace this if people want to choose their own.
const RULES: Array<[RegExp, CategoryLook]> = [
  [/health|medic|pharma|doctor|gym|fitness/i, { ...teal, icon: heart }],
  [/grocer|kirana|supermarket|\bmart\b/i, { ...green, icon: cart }],
  [
    /food|dining|restaurant|swiggy|zomato|\beat|cafe|coffee/i,
    { ...orange, icon: cutlery },
  ],
  [/shopping|cloth|amazon|flipkart/i, { ...pink, icon: bag }],
  [
    /transport|travel|fuel|petrol|metro|\bcabs?\b|\bcar\b|\bauto\b/i,
    { ...purple, icon: car },
  ],
  [/power|electric|water|\bgas\b|utilit/i, { ...amber, icon: bolt }],
  [/mobile|phone|internet|recharge|wifi/i, { ...teal, icon: phone }],
  [/rent|home|house|\bemi\b|loan|bill/i, { ...blue, icon: home }],
  [/fun|entertain|movie|ticket|game|subscri/i, { ...amber, icon: ticket }],
  [/gift|donat|festiv/i, { ...pink, icon: gift }],
  [/saving|invest|\bsip\b/i, { ...green, icon: cash }],
];

/** The picture and color for a category, picked from its name. */
export function categoryLook(
  name: string | undefined,
  isIncome = false,
): CategoryLook {
  if (isIncome) {
    const color = /refund|cashback/i.test(name ?? '')
      ? teal
      : /salary|income|bonus/i.test(name ?? '')
        ? green
        : purple;
    return { ...color, icon: cash };
  }
  const match = RULES.find(([pattern]) => name && pattern.test(name));
  if (match) {
    return match[1];
  }
  // Unknown names keep one color of their own, whatever else is on screen.
  const sum = [...(name ?? '')].reduce((n, c) => n + c.charCodeAt(0), 0);
  return { ...ALL_COLORS[sum % ALL_COLORS.length], icon: tag };
}
