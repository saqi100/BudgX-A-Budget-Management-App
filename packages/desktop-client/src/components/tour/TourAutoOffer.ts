import { useEffect, useRef } from 'react';

import { useIsTestEnv } from '#hooks/useIsTestEnv';
import { useLocalPref } from '#hooks/useLocalPref';

import { useTour } from './TourProvider';

/** Starts the tour the first time someone opens a budget. Every step has
 * "Skip tour"; finishing or skipping marks it seen. */
export function TourAutoOffer() {
  const isTestEnv = useIsTestEnv();
  const { startTour } = useTour();
  const [introSeen] = useLocalPref('tour.introSeen');
  const hasStarted = useRef(false);

  useEffect(() => {
    if (hasStarted.current || introSeen || isTestEnv) {
      return;
    }
    hasStarted.current = true;
    startTour();
  }, [introSeen, isTestEnv, startTour]);

  return null;
}
