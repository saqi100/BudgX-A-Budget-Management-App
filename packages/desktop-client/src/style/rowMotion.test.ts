import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  markAdded,
  markSlide,
  pageEntryClass,
  rowEntryClass,
} from './rowMotion';

describe('rowMotion', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('flashes only the new row, and only for a moment', () => {
    markAdded('a');
    expect(rowEntryClass('a')).toBe('fx-flash');
    expect(rowEntryClass('b')).toBe('');
    vi.advanceTimersByTime(6000);
    expect(rowEntryClass('a')).toBe('');
  });

  it('slides the page that follows a tab tap, then goes back to a fade', () => {
    markSlide('back');
    expect(pageEntryClass()).toBe('fx-page-back');
    vi.advanceTimersByTime(2000);
    expect(pageEntryClass()).toBe('fx-page-in');
  });
});
