import {
  currencyToAmount,
  getNumberFormat,
} from '@actual-app/core/shared/util';

// Currency symbols, codes and words ("$", "€", "USD", "Rs.") around a number.
const AROUND_NUMBER = /^[\p{L}\p{Sc}\s.]+|[\p{L}\p{Sc}\s]+$/gu;
// Digits and the separators of every number format (comma, dot, apostrophe,
// right single quote, narrow and normal no-break spaces, space).
const NUMBER_ONLY = new RegExp("^[\\d.,'\\u2019\\u202F\\u00A0 ]+$");

/**
 * Parses an amount typed by the user, in the number format chosen in
 * Settings ("1,234.56", "1.234,56", "1 234,56", "1'234.56", "1,23,456.78"),
 * with or without a currency symbol or code.
 *
 * Returns the amount in cents. Empty -> null. Not a valid amount -> undefined.
 */
export function parseMoney(text: string): number | null | undefined {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const clean = trimmed.replace(AROUND_NUMBER, '');
  if (!NUMBER_ONLY.test(clean) || !/\d/.test(clean)) return undefined;
  const value = currencyToAmount(clean);
  return value != null && Number.isFinite(value) && value >= 0
    ? Math.round(value * 100)
    : undefined;
}

/** Cents -> text for an input, using the chosen decimal separator. */
export function moneyToText(value: number | null | undefined) {
  if (value == null) return '';
  return String(value / 100).replace('.', getNumberFormat().decimalSeparator);
}
