import { createHash } from 'node:crypto';

const MONTHS = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

export function monthNum(name) {
  return MONTHS[String(name).slice(0, 3).toLowerCase()];
}

/** Builds YYYY-MM-DD; two-digit years are 20xx. Returns null if invalid. */
export function ymd(year, month, day) {
  let y = Number(year);
  if (y < 100) y += 2000;
  const m = typeof month === 'string' && !/^\d+$/.test(month) ? monthNum(month) : Number(month);
  const d = Number(day);
  if (!y || !m || !d || m > 12 || d > 31) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** "1,23,456.78" -> 12345678 (paise). */
export function toPaise(text) {
  const n = Number(String(text).replace(/[,\s]/g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

export function hashId(...parts) {
  return createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 20);
}

export function daysBetween(a, b) {
  return Math.abs(Date.parse(a) - Date.parse(b)) / 86400000;
}

export function tidyPayee(s) {
  return String(s)
    .replace(/\s+/g, ' ')
    .replace(/^UPI-/i, '')
    .replace(/\s*\(Ref#.*?\)\s*/i, ' ')
    .trim();
}

/** Plain text from an HTML email body. */
export function htmlToText(html) {
  return String(html ?? '')
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/[ \t ]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n');
}
