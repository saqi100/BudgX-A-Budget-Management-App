import { describe, expect, it } from 'vitest';

import {
  getEnabledMobileModules,
  getMobileModuleForPath,
  getMobileModulePath,
  isTopLevelMobilePath,
  layoutMobileNav,
  MOBILE_MODULE_IDS,
  moveMobileTab,
  orderMobileTabs,
  parseMobileViewMode,
  splitMobileNavModules,
} from './viewMode';

describe('mobile view modes', () => {
  it('defaults unknown values to basic', () => {
    expect(parseMobileViewMode(undefined)).toBe('basic');
    expect(parseMobileViewMode('fancy')).toBe('basic');
    expect(parseMobileViewMode('custom')).toBe('custom');
  });

  it('basic shows Savings and Reports', () => {
    expect(getEnabledMobileModules('basic', { payees: true })).toEqual([
      'savings',
      'reports',
    ]);
  });

  it('advanced shows every module', () => {
    expect(getEnabledMobileModules('advanced', { reports: false })).toEqual([
      ...MOBILE_MODULE_IDS,
    ]);
  });

  it('custom follows the toggles and falls back to basic', () => {
    expect(
      getEnabledMobileModules('custom', {
        reports: false,
        savings: true,
        payees: true,
      }),
    ).toEqual(['savings', 'payees']);
    expect(getEnabledMobileModules('custom', undefined)).toEqual([
      'savings',
      'reports',
    ]);
  });

  it('maps paths to modules', () => {
    expect(getMobileModuleForPath('/reports/abc')).toBe('reports');
    // Credit cards live in the Bank & Cards tab, not a tab of their own.
    expect(getMobileModuleForPath('/settings/credit-cards')).toBeNull();
    expect(getMobileModuleForPath('/payees/123')).toBe('payees');
    expect(getMobileModuleForPath('/bank-sync/account/1/edit')).toBe(
      'bank-sync',
    );
    expect(getMobileModuleForPath('/settings/general')).toBeNull();
    expect(getMobileModuleForPath('/budget')).toBeNull();
    expect(getMobileModuleForPath('/accounts/1')).toBeNull();
  });

  it('every module path maps back to its module', () => {
    for (const id of MOBILE_MODULE_IDS) {
      expect(getMobileModuleForPath(getMobileModulePath(id))).toBe(id);
    }
  });

  it('splits modules between the bar and the More sheet', () => {
    expect(splitMobileNavModules(['reports'])).toEqual({
      inline: ['reports'],
      overflow: [],
    });
    expect(splitMobileNavModules(['reports', 'schedules'])).toEqual({
      inline: ['reports', 'schedules'],
      overflow: [],
    });
    expect(splitMobileNavModules(['reports', 'schedules', 'payees'])).toEqual({
      inline: ['reports'],
      overflow: ['schedules', 'payees'],
    });
  });

  it('orders tabs by the saved order, new tabs after', () => {
    expect(
      orderMobileTabs(
        ['budget', 'accounts', 'reports', 'savings', 'payees'],
        ['savings', 'budget', 'accounts'],
      ),
    ).toEqual(['savings', 'budget', 'accounts', 'reports', 'payees']);
    expect(orderMobileTabs(['budget', 'accounts'], undefined)).toEqual([
      'budget',
      'accounts',
    ]);
  });

  it('moves a tab one step and stops at the ends', () => {
    expect(
      moveMobileTab(['budget', 'accounts', 'reports'], 'reports', -1),
    ).toEqual(['budget', 'reports', 'accounts']);
    expect(moveMobileTab(['budget', 'accounts'], 'budget', -1)).toEqual([
      'budget',
      'accounts',
    ]);
  });

  it('lays out the bar around the add button', () => {
    expect(
      layoutMobileNav(['savings', 'budget', 'accounts', 'reports']),
    ).toEqual({
      left: ['savings', 'budget'],
      right: ['accounts', 'reports'],
      overflow: [],
    });
    expect(
      layoutMobileNav(['budget', 'accounts', 'reports', 'payees', 'tags']),
    ).toEqual({
      left: ['budget', 'accounts'],
      right: ['reports'],
      overflow: ['payees', 'tags'],
    });
  });

  it('shows the header buttons only on the pages the tabs open', () => {
    for (const path of [
      '/home',
      '/activity',
      '/more',
      '/budget',
      '/accounts',
      '/reports',
      '/reports/3f2504e0-4f89-41d3-9a0c-0305e82c3301',
      '/schedules',
      '/settings/savings',
      '/settings/payees',
    ]) {
      expect(isTopLevelMobilePath(path)).toBe(true);
    }
    for (const path of [
      '/settings',
      '/settings/display',
      '/accounts/abc',
      '/transactions/new',
      '/categories/abc',
      '/reports/net-worth',
    ]) {
      expect(isTopLevelMobilePath(path)).toBe(false);
    }
  });
});
