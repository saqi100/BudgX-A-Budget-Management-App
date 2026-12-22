import { useTranslation } from 'react-i18next';

import { SvgCreditCard, SvgWallet } from '@actual-app/components/icons/v1';

import {
  CORE_TAB_IDS,
  getEnabledMobileModules,
  getMobileModulePath,
  MOBILE_MODULE_IDS,
  moveMobileTab,
  orderMobileTabs,
  parseMobileViewMode,
} from '#components/mobile/viewMode';
import type {
  MobileModuleId,
  MobileModuleToggles,
  MobileTabId,
  MobileViewMode,
} from '#components/mobile/viewMode';
import { useSidebarMenuItemDetails } from '#components/sidebar/useSidebarMenuItemDetails';
import { useLocalPref } from '#hooks/useLocalPref';
import { useSidebarMenu } from '#hooks/useSidebarMenu';

export type MobileModuleDetails = ReturnType<
  typeof useSidebarMenuItemDetails
>[MobileModuleId] & {
  id: MobileTabId;
  /** Short label for the bottom bar. */
  label: string;
  description: string;
  path: string;
};

/**
 * The phone layout's view mode and the optional tabs it shows. Stored per
 * budget on this device, and shared live between every component using it.
 */
export function useMobileViewMode() {
  const [modePref, setModePref] = useLocalPref('mobile.viewMode');
  const [togglesPref, setTogglesPref] = useLocalPref('mobile.customModules');
  const [orderPref, setOrderPref] = useLocalPref('mobile.tabOrder');
  const { isItemAvailable } = useSidebarMenu();
  const details = useMobileModuleDetails();

  const mode = parseMobileViewMode(modePref);
  const toggles: MobileModuleToggles = togglesPref ?? {};
  const availableModules = MOBILE_MODULE_IDS.filter(id => isItemAvailable(id));
  const enabledModules = getEnabledMobileModules(mode, toggles).filter(id =>
    isItemAvailable(id),
  );

  /** Budget, Accounts and the enabled modules, in the user's order. */
  const orderedTabs = orderMobileTabs(
    [...CORE_TAB_IDS, ...enabledModules],
    orderPref,
  );
  const moveTab = (id: MobileTabId, step: -1 | 1) => {
    const visible = moveMobileTab(orderedTabs, id, step);
    // Keep hidden tabs' saved places so switching them back on restores them.
    const hidden = (orderPref ?? []).filter(
      saved => !visible.some(tab => tab === saved),
    );
    setOrderPref([...visible, ...hidden]);
  };
  const resetOrder = () => setOrderPref([]);

  const setMode = (next: MobileViewMode) => {
    if (next === 'custom' && mode !== 'custom' && !togglesPref) {
      // Start the checklist from what is on screen right now.
      const current = getEnabledMobileModules(mode, toggles);
      setTogglesPref(
        Object.fromEntries(
          MOBILE_MODULE_IDS.map(id => [id, current.includes(id)]),
        ),
      );
    }
    setModePref(next);
  };

  const setModuleEnabled = (id: MobileModuleId, isOn: boolean) => {
    const current = getEnabledMobileModules('custom', toggles);
    setTogglesPref({
      ...Object.fromEntries(
        MOBILE_MODULE_IDS.map(moduleId => [
          moduleId,
          current.includes(moduleId),
        ]),
      ),
      [id]: isOn,
    });
    if (mode !== 'custom') {
      setModePref('custom');
    }
  };

  return {
    mode,
    setMode,
    toggles,
    setModuleEnabled,
    availableModules,
    enabledModules,
    isModuleEnabled: (id: MobileModuleId) => enabledModules.includes(id),
    orderedTabs,
    moveTab,
    resetOrder,
    hasCustomOrder: (orderPref ?? []).length > 0,
    details,
  };
}

export function useMobileModuleDetails(): Record<
  MobileTabId,
  MobileModuleDetails
> {
  const { t } = useTranslation();
  const sidebar = useSidebarMenuItemDetails();

  const extra: Record<MobileModuleId, { label: string; description: string }> =
    {
      reports: {
        label: t('Reports'),
        description: t('Charts, dashboards and net worth'),
      },
      schedules: {
        label: t('Schedules'),
        description: t('Upcoming bills and recurring payments'),
      },
      savings: {
        label: t('Savings'),
        description: t('Savings, investments and your FIRE number'),
      },
      'bank-sync': {
        label: t('Bank & Payment'),
        description: t('Bank accounts and payment apps'),
      },
      payees: {
        label: t('Payees'),
        description: t('People and shops you pay'),
      },
      rules: {
        label: t('Rules'),
        description: t('Automatic categorization'),
      },
      tags: {
        label: t('Tags'),
        description: t('Labels for transactions'),
      },
    };

  const core: Record<(typeof CORE_TAB_IDS)[number], MobileModuleDetails> = {
    budget: {
      id: 'budget',
      title: t('Budget'),
      label: t('Budget'),
      description: t('Your monthly budget'),
      Icon: SvgWallet,
      path: '/budget',
    },
    accounts: {
      id: 'accounts',
      title: t('Accounts'),
      label: t('Accounts'),
      description: t('Bank accounts, credit cards and loans'),
      Icon: SvgCreditCard,
      path: '/accounts',
    },
  };

  const modules = Object.fromEntries(
    MOBILE_MODULE_IDS.map(id => [
      id,
      {
        ...sidebar[id],
        ...extra[id],
        id,
        path: getMobileModulePath(id),
      },
    ]),
  ) as Record<MobileModuleId, MobileModuleDetails>;

  return { ...core, ...modules };
}
