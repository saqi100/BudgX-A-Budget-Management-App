import { useEffect } from 'react';

import { getCurrency } from '@actual-app/core/shared/currencies';
import type { SyncedPrefs } from '@actual-app/core/types/prefs';

import { saveSyncedPrefs } from '#prefs/prefsSlice';
import { useDispatch, useSelector } from '#redux';
import { currencyForRegion, detectRegion } from '#util/region';

/**
 * Gives an open budget the local currency and its number format (rupees and
 * 1,00,000 in India, dollars in the US, …) the first time it is opened
 * without either setting. Falls back to rupees when the region is unknown.
 * Choices the user has already made, including "no currency", are kept.
 */
export function useRegionalMoneyDefaults() {
  const dispatch = useDispatch();
  const budgetId = useSelector(state => state.prefs.local.id);
  const currencyCode = useSelector(
    state => state.prefs.synced.defaultCurrencyCode,
  );
  const numberFormat = useSelector(state => state.prefs.synced.numberFormat);

  useEffect(() => {
    if (!budgetId) return;
    const code = currencyCode ?? currencyForRegion(detectRegion()) ?? 'INR';
    const prefs: SyncedPrefs = {};
    if (currencyCode === undefined) prefs.defaultCurrencyCode = code;
    if (numberFormat === undefined) {
      prefs.numberFormat = getCurrency(code).numberFormat;
    }
    if (Object.keys(prefs).length > 0) {
      void dispatch(saveSyncedPrefs({ prefs }));
    }
  }, [budgetId, currencyCode, numberFormat, dispatch]);
}
