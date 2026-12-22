import { afterEach, describe, expect, it, vi } from 'vitest';

import { currencyForRegion, detectRegion } from './region';

describe('region defaults', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reads India from the time zone even with a US English phone', () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
      timeZone: 'Asia/Kolkata',
    } as Intl.ResolvedDateTimeFormatOptions);
    expect(detectRegion()).toBe('IN');
  });

  it('maps regions to supported currencies', () => {
    expect(currencyForRegion('IN')).toBe('INR');
    expect(currencyForRegion('US')).toBe('USD');
    expect(currencyForRegion('DE')).toBe('EUR');
    expect(currencyForRegion('AQ')).toBeNull();
    expect(currencyForRegion(null)).toBeNull();
  });
});
