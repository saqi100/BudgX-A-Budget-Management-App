import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';

import { useResponsive } from '@actual-app/components/hooks/useResponsive';

import { getMobileModuleForPath } from '#components/mobile/viewMode';
import { useMobileViewMode } from '#hooks/useMobileViewMode';

/**
 * On phones, bank sync and recurring payments send the user back to the budget
 * unless switched on in the view settings: nothing else links to them. The
 * other pages are always open, from the bar or from More.
 */
export function MobileViewGuard({ children }: { children: ReactNode }) {
  const { isNarrowWidth } = useResponsive();
  const { pathname } = useLocation();
  const { isModuleEnabled } = useMobileViewMode();

  const module = getMobileModuleForPath(pathname);
  if (
    isNarrowWidth &&
    (module === 'schedules' || module === 'bank-sync') &&
    !isModuleEnabled(module)
  ) {
    return <Navigate to="/budget" replace />;
  }

  return children;
}
