import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useFormat } from './useFormat';

const prefs: Record<string, string> = {};

vi.mock('./useSyncedPref', () => ({
  useSyncedPref: (name: string) => [
    name === 'defaultCurrencyCode' ? 'JPY' : prefs[name],
    vi.fn(),
  ],
}));

describe('useFormat', () => {
  it('reads and shows amounts ×100 in a currency without decimals', () => {
    const format = renderHook(() => useFormat()).result.current;

    expect(format(150000, 'financial')).toBe('‪¥‬1,500');
    expect(format.forEdit(150000)).toBe('1,500');
    expect(format.fromEdit('1500')).toBe(150000);
    expect(format.fromEdit(format.forEdit(150050))).toBe(150050);
  });

  it('masks amounts on phones when balances are hidden, but not while editing', () => {
    prefs.isPrivacyEnabled = 'true';
    const { innerWidth } = window;
    window.innerWidth = 390;
    try {
      const format = renderHook(() => useFormat()).result.current;

      expect(format(150000, 'financial')).toBe('‪¥‬••••');
      expect(format(-150000, 'financial-no-decimals')).toBe('‪¥‬••••');
      expect(format.forEdit(150000)).toBe('1,500');
    } finally {
      window.innerWidth = innerWidth;
      delete prefs.isPrivacyEnabled;
    }
  });
});
