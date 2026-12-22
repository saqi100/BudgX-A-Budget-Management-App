/**
 * Mobile view modes decide which optional tabs and pages the phone layout
 * shows. Budget, Accounts (bank accounts, credit cards and loans) and the
 * new-transaction button are always in the bar, and Settings is always in the page header; everything listed in
 * MOBILE_MODULE_IDS can be switched off.
 */
export const MOBILE_VIEW_MODES = ['basic', 'advanced', 'custom'] as const;

export type MobileViewMode = (typeof MOBILE_VIEW_MODES)[number];

export const MOBILE_MODULE_IDS = [
  'savings',
  'reports',
  'schedules',
  'bank-sync',
  'payees',
  'rules',
  'tags',
] as const;

export type MobileModuleId = (typeof MOBILE_MODULE_IDS)[number];

export function isMobileModuleId(id: string): id is MobileModuleId {
  return MOBILE_MODULE_IDS.some(moduleId => moduleId === id);
}

export type MobileModuleToggles = Partial<Record<MobileModuleId, boolean>>;

/** Tabs that are always on; they can be moved but not hidden. */
export const CORE_TAB_IDS = ['budget', 'accounts'] as const;

export type MobileTabId = (typeof CORE_TAB_IDS)[number] | MobileModuleId;

/** The tabs the basic phone layout shows: Savings and Reports. */
const BASIC_MODULES: readonly MobileModuleId[] = ['savings', 'reports'];

export function parseMobileViewMode(raw: unknown): MobileViewMode {
  return MOBILE_VIEW_MODES.find(mode => mode === raw) ?? 'basic';
}

function isDefaultOn(id: MobileModuleId) {
  return BASIC_MODULES.includes(id);
}

/** Enabled modules, in display order. */
export function getEnabledMobileModules(
  mode: MobileViewMode,
  toggles: MobileModuleToggles | undefined,
): MobileModuleId[] {
  switch (mode) {
    case 'advanced':
      return [...MOBILE_MODULE_IDS];
    case 'custom':
      return MOBILE_MODULE_IDS.filter(id => toggles?.[id] ?? isDefaultOn(id));
    default:
      return MOBILE_MODULE_IDS.filter(isDefaultOn);
  }
}

/** Where a module lives in the phone layout. */
export function getMobileModulePath(id: MobileModuleId): string {
  return id === 'reports' || id === 'schedules' ? `/${id}` : `/settings/${id}`;
}

/**
 * The module a path belongs to, or null for pages that are always available
 * (budget, accounts, transactions, settings, ...).
 */
export function getMobileModuleForPath(
  pathname: string,
): MobileModuleId | null {
  const [first, second] = pathname.split('/').filter(Boolean);
  const segment = first === 'settings' ? second : first;
  return MOBILE_MODULE_IDS.find(id => id === segment) ?? null;
}

/**
 * Whether a path is a tab's own page (not a page opened from one). These pages
 * show the eye and the profile button in their header.
 */
export function isTopLevelMobilePath(pathname: string): boolean {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 1) {
    return [
      'home',
      'activity',
      'more',
      'budget',
      'accounts',
      'reports',
      'schedules',
    ].includes(segments[0]);
  }
  if (segments.length === 2 && segments[0] === 'reports') {
    // A dashboard, whose address ends with its id, not a single report.
    return /^[0-9a-f-]{36}$/.test(segments[1]);
  }
  return (
    segments.length === 2 &&
    segments[0] === 'settings' &&
    getMobileModuleForPath(pathname) !== null
  );
}

/**
 * Puts tabs in the user's saved order. Tabs missing from the saved order
 * (newly switched on, or never moved) keep their default place after them.
 */
export function orderMobileTabs(
  tabs: MobileTabId[],
  savedOrder: readonly string[] | undefined,
): MobileTabId[] {
  const order = savedOrder ?? [];
  const rank = (id: MobileTabId) => {
    const index = order.indexOf(id);
    return index === -1 ? order.length + tabs.indexOf(id) : index;
  };
  return [...tabs].sort((a, b) => rank(a) - rank(b));
}

/** Moves a tab one step earlier (-1) or later (+1) among `visible` tabs. */
export function moveMobileTab(
  visible: MobileTabId[],
  id: MobileTabId,
  step: -1 | 1,
): MobileTabId[] {
  const index = visible.indexOf(id);
  const target = index + step;
  if (index === -1 || target < 0 || target >= visible.length) {
    return visible;
  }
  const next = [...visible];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/**
 * Splits ordered tabs between the bar and the More sheet. The first two sit
 * left of the add button; up to two more fit on its right, otherwise one
 * plus "More".
 */
export function layoutMobileNav(tabs: MobileTabId[]): {
  left: MobileTabId[];
  right: MobileTabId[];
  overflow: MobileTabId[];
} {
  const left = tabs.slice(0, 2);
  const { inline, overflow } = splitMobileNavModules(tabs.slice(2));
  return { left, right: inline, overflow };
}

/**
 * The bottom bar has room for a few optional tabs. With more than
 * `maxInline` enabled, the first ones stay in the bar and the rest go into
 * the "More" sheet.
 */
export function splitMobileNavModules<T>(
  modules: T[],
  maxInline = 2,
): { inline: T[]; overflow: T[] } {
  if (modules.length <= maxInline) {
    return { inline: modules, overflow: [] };
  }
  return {
    inline: modules.slice(0, maxInline - 1),
    overflow: modules.slice(maxInline - 1),
  };
}
