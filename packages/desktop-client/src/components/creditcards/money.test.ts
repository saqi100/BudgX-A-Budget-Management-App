import { setNumberFormat } from '@actual-app/core/shared/util';
import { afterEach, describe, expect, it } from 'vitest';

import { moneyToText, parseMoney } from './money';

describe('parseMoney', () => {
  afterEach(() => {
    setNumberFormat({ format: 'comma-dot', hideFraction: false });
  });

  it('reads empty and invalid text', () => {
    expect(parseMoney('')).toBeNull();
    expect(parseMoney('   ')).toBeNull();
    expect(parseMoney('abc')).toBeUndefined();
    expect(parseMoney('12x4')).toBeUndefined();
    expect(parseMoney('-5')).toBeUndefined();
  });

  it('strips any currency symbol or code', () => {
    expect(parseMoney('$1,234.56')).toBe(123456);
    expect(parseMoney('₹ 1,23,456.78')).toBe(12345678);
    expect(parseMoney('£12')).toBe(1200);
    expect(parseMoney('USD 99.5')).toBe(9950);
    expect(parseMoney('Rs. 1,000')).toBe(100000);
  });

  it('follows a comma-decimal number format', () => {
    setNumberFormat({ format: 'dot-comma', hideFraction: false });
    expect(parseMoney('1.234,56 €')).toBe(123456);
    expect(parseMoney('1.000')).toBe(100000);
    expect(parseMoney('12,5')).toBe(1250);
  });

  it('follows a space-comma number format', () => {
    setNumberFormat({ format: 'space-comma', hideFraction: false });
    expect(parseMoney('1\u202F234,56')).toBe(123456);
  });

  it('round-trips with moneyToText', () => {
    setNumberFormat({ format: 'dot-comma', hideFraction: false });
    expect(moneyToText(123456)).toBe('1234,56');
    expect(parseMoney(moneyToText(123456))).toBe(123456);
    expect(moneyToText(null)).toBe('');
  });
});
