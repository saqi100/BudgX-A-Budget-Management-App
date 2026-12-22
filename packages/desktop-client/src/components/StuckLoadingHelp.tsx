import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useSelector } from '#redux';

import { StartupRecovery } from './StartupRecovery';

const STUCK_AFTER_MS = 6000;

/** Shown under a loading message that has not changed for a while, so people
 * are never left waiting on a spinner with no way out. */
export function StuckLoadingHelp() {
  const { t } = useTranslation();
  const [isStuck, setIsStuck] = useState(false);
  const step = useSelector(state => state.app.loadingText);

  useEffect(() => {
    const timer = setTimeout(() => setIsStuck(true), STUCK_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  return isStuck ? (
    <StartupRecovery
      reason={`Stuck at: ${step}`}
      message={t('This is taking longer than usual.')}
    />
  ) : null;
}
