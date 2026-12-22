import { useLocation } from 'react-router';

import { MobilePrivacyButton } from './MobilePrivacyButton';
import { MobileProfileButton } from './profile/MobileProfileButton';
import { isTopLevelMobilePath } from './viewMode';

/** What every tab's own page has at the right of its header. */
export function TabHeaderButtons() {
  const { pathname } = useLocation();
  if (!isTopLevelMobilePath(pathname)) {
    return null;
  }
  return (
    <>
      <MobilePrivacyButton />
      <MobileProfileButton />
    </>
  );
}
