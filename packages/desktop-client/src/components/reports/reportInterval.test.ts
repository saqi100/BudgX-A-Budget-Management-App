import { describe, expect, it } from 'vitest';

import {
  autoInterval,
  intervalDefaultRange,
  intervalKey,
  intervalKeys,
  isReportInterval,
} from './reportInterval';

describe('intervalDefaultRange', () => {
  const today = '2026-05-20';

  it('shows the last 30 days by day', () => {
    expect(intervalDefaultRange('Daily', today)).toEqual({
      start: '2026-04-21',
      end: today,
      mode: 'sliding-window',
    });
  });

  it('shows the last 12 weeks by week', () => {
    const range = intervalDefaultRange('Weekly', today);
    expect(range.start).toBe('2026-02-26');
    expect(range.end).toBe(today);
  });

  it('shows the last 12 months by month', () => {
    expect(intervalDefaultRange('Monthly', today)).toEqual({
      start: '2025-06',
      end: '2026-05',
      mode: 'sliding-window',
    });
  });

  it('starts quarters on a quarter boundary, 8 quarters back', () => {
    expect(intervalDefaultRange('Quarterly', today)).toEqual({
      start: '2024-07',
      end: '2026-05',
      mode: 'static',
    });
    expect(intervalKeys('2024-07-01', '2026-05-20', 'Quarterly')).toHaveLength(
      8,
    );
  });

  it('shows five calendar years by year', () => {
    expect(intervalDefaultRange('Yearly', today)).toEqual({
      start: '2022-01',
      end: '2026-05',
      mode: 'static',
    });
  });
});

describe('intervalKey', () => {
  it('puts a day in its bucket', () => {
    expect(intervalKey('2026-05-20', 'Daily')).toBe('2026-05-20');
    expect(intervalKey('2026-05-20', 'Monthly')).toBe('2026-05');
    expect(intervalKey('2026-05-20', 'Quarterly')).toBe('2026-04');
    expect(intervalKey('2026-05', 'Quarterly')).toBe('2026-04');
    expect(intervalKey('2026-05-20', 'Yearly')).toBe('2026');
    // 2026-05-20 is a Wednesday; weeks start on Sunday by default.
    expect(intervalKey('2026-05-20', 'Weekly')).toBe('2026-05-17');
    expect(intervalKey('2026-05-20', 'Weekly', '1')).toBe('2026-05-18');
  });
});

describe('autoInterval', () => {
  it('keeps short ranges daily and longer ones monthly', () => {
    expect(autoInterval('2026-03', '2026-05')).toBe('Daily');
    expect(autoInterval('2025-06', '2026-05')).toBe('Monthly');
  });
});

describe('isReportInterval', () => {
  it('accepts only known intervals', () => {
    expect(isReportInterval('Quarterly')).toBe(true);
    expect(isReportInterval('Hourly')).toBe(false);
    expect(isReportInterval(null)).toBe(false);
  });
});
