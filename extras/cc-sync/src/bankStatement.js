// Turns a bank or UPI statement (Excel or PDF, optionally password-locked)
// into a plain CSV that Actual's own import screen can read.
import officeCrypto from 'officecrypto-tool';
import * as XLSX from 'xlsx';

import { PdfPasswordError, pdfToRows } from './pdf.js';

export class FilePasswordError extends Error {}

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const DATE_RE =
  /^(\d{1,2})[-/. ]([A-Za-z]{3,9}|\d{1,2})[-/., ]*(\d{2,4})\b|^(\d{4})-(\d{2})-(\d{2})\b/;
const HEADER_DATE = /date|\bdt\b/i;
const HEADER_MONEY = /debit|withdraw|credit|deposit|amount|paid|received/i;

/** Day-first dates (as Indian banks print them) become yyyy-mm-dd. */
export function normalizeDate(text) {
  const m = String(text).trim().match(DATE_RE);
  if (!m) return null;
  let year, month, day;
  if (m[4]) {
    [year, month, day] = [Number(m[4]), Number(m[5]), Number(m[6])];
  } else {
    day = Number(m[1]);
    month = Number(m[2]);
    if (Number.isNaN(month)) {
      month = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1;
    }
    year = Number(m[3]);
    if (year < 100) year += 2000;
  }
  if (!isCalendarDate(year, month, day)) return null;
  const pad = n => String(n).padStart(2, '0');
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** True for a day that exists: no 31 April or 29 February 2025. */
export function isCalendarDate(year, month, day) {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day)
  ) {
    return false;
  }
  if (month < 1 || month > 12 || day < 1) return false;
  // Day 0 of the next month is the last day of this one.
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** "1,234.50 Dr" -> "-1234.50"; anything that is not an amount is kept. */
function normalizeAmount(text, isBalance) {
  const s = String(text).trim();
  const m = s.match(
    /^(?:₹|rs\.?|inr)?\s*(-?)\(?([\d,]+(?:\.\d+)?)\)?\s*(cr|dr)?\.?$/i,
  );
  if (!m || !/\d/.test(m[2])) return s;
  const value = m[2].replace(/,/g, '');
  const negative =
    m[1] === '-' ||
    /^\(.*\)$/.test(s) ||
    (!isBalance && /dr/i.test(m[3] ?? ''));
  return negative ? `-${value}` : value;
}

/**
 * Text a spreadsheet would run as a formula (=, +, -, @, tab, return) gets a
 * leading apostrophe, so opening the CSV can't run anything. Plain numbers
 * like -12.50 are left alone: they are amounts, not formulas.
 */
export function neutralizeCsvCell(value) {
  const text = String(value ?? '');
  if (/^[-+]?[\d,]+(\.\d+)?$/.test(text)) return text;
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

export function toCsv(rows) {
  return rows
    .map(r =>
      r.map(v => `"${neutralizeCsvCell(v).replace(/"/g, '""')}"`).join(','),
    )
    .join('\n');
}

function isHeader(cells) {
  return (
    cells.some(c => HEADER_DATE.test(c)) &&
    cells.some(c => HEADER_MONEY.test(c))
  );
}

/** Keeps the header and the rows that start with a date in a date column. */
function cleanTable(header, rows) {
  const dateCols = header
    .map((h, i) => (HEADER_DATE.test(h) ? i : -1))
    .filter(i => i >= 0);
  const balanceCols = new Set(
    header.map((h, i) => (/balance/i.test(h) ? i : -1)),
  );
  const out = [];
  for (const row of rows) {
    if (!dateCols.some(i => normalizeDate(row[i] ?? ''))) continue;
    out.push(
      header.map((_, i) => {
        const cell = row[i] ?? '';
        if (dateCols.includes(i)) return normalizeDate(cell) ?? cell;
        return normalizeAmount(cell, balanceCols.has(i));
      }),
    );
  }
  return simplify([header, ...out]);
}

/**
 * Rewrites a bank table as Date, Payee, Debit, Credit, Notes, which Actual's
 * import screen maps on its own. Also works out the statement's closing
 * balance from its running balance column, if every row agrees with it.
 * Tables it does not understand are returned unchanged.
 */
function simplify([header, ...rows]) {
  const find = (re, skip = []) =>
    header.findIndex((h, i) => re.test(h) && !skip.includes(i));
  const date = find(HEADER_DATE);
  const balance = find(/balance/i);
  const debit = find(/debit|withdraw|paid out|\bdr\b/i, [balance]);
  const credit = find(/credit|deposit|paid in|received|\bcr\b/i, [
    balance,
    debit,
  ]);
  const amount = find(/amount|amt/i, [balance, debit, credit]);
  const payee = find(
    /narration|description|particulars|details|remarks|transaction/i,
    [date],
  );
  const ref = find(/ref|chq|cheque|utr/i, [payee, date]);
  if (date < 0 || payee < 0 || (debit < 0 && credit < 0 && amount < 0)) {
    return { table: [header, ...rows], balance: null };
  }
  const num = v => Number(String(v ?? '').replace(/[^\d.-]/g, '')) || 0;
  const table = [['Date', 'Payee', 'Debit', 'Credit', 'Notes']];
  const parsed = [];
  for (const r of rows) {
    const value =
      debit >= 0 || credit >= 0
        ? (credit >= 0 ? num(r[credit]) : 0) -
          (debit >= 0 ? Math.abs(num(r[debit])) : 0)
        : num(r[amount]);
    const bal =
      balance >= 0 && /\d/.test(r[balance] ?? '') ? num(r[balance]) : null;
    parsed.push({ date: r[date], value, bal });
    const name = payeeName(r[payee]);
    const notes = [
      name !== r[payee] ? r[payee] : '',
      ref >= 0 && r[ref] ? `Ref ${r[ref]}` : '',
      bal != null ? `Balance ${bal.toFixed(2)}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    table.push([
      r[date],
      name,
      value < 0 ? (-value).toFixed(2) : '',
      value > 0 ? value.toFixed(2) : '',
      notes,
    ]);
  }
  return { table, balance: statementBalance(parsed) };
}

/**
 * A readable payee from a bank's description: drops reference numbers,
 * UPI handles and repeated words, keeping names like "CRED Club".
 */
export function payeeName(description) {
  const words = String(description ?? '')
    .split(/\s+/)
    .filter(Boolean);
  const kept = [];
  for (const w of words) {
    if (/^transfer$/i.test(w)) continue;
    if ((w.match(/\d/g) ?? []).length >= 5) continue;
    if (/^[A-Z]@\d+$/i.test(w) || /^I?B?HIB-$|^HIB-$/.test(w)) continue;
    if (kept.at(-1)?.toLowerCase() === w.toLowerCase()) continue;
    kept.push(w);
  }
  const name = kept.join(' ').slice(0, 60).trim();
  return name || String(description ?? '').trim();
}

/**
 * Closing balance and dates, only when each row's running balance follows
 * from the one before it (so nothing was misread).
 */
function statementBalance(rows) {
  if (rows.length === 0 || rows.some(r => r.bal == null)) return null;
  const newestFirst = rows[0].date > rows.at(-1).date;
  const ordered = newestFirst ? [...rows].reverse() : rows;
  for (let i = 1; i < ordered.length; i++) {
    if (
      Math.abs(ordered[i - 1].bal + ordered[i].value - ordered[i].bal) > 0.005
    )
      return null;
  }
  const last = ordered.at(-1);
  return {
    closing: Math.round(last.bal * 100),
    closingDate: last.date,
    openingDate: ordered[0].date,
    opening: Math.round((ordered[0].bal - ordered[0].value) * 100),
  };
}

// ---- Excel ---------------------------------------------------------------

function cellText(v) {
  if (v instanceof Date) {
    const pad = n => String(n).padStart(2, '0');
    return `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`;
  }
  return String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function unlockOffice(data, passwords) {
  if (!officeCrypto.isEncrypted(data)) return data;
  for (const password of passwords) {
    try {
      return await officeCrypto.decrypt(data, { password });
    } catch {
      // wrong password, try the next one
    }
  }
  throw new FilePasswordError();
}

export async function excelToCsv(data, passwords = []) {
  const unlocked = await unlockOffice(data, passwords);
  const book = XLSX.read(unlocked, { type: 'buffer', cellDates: true });
  // The transactions are on the sheet with the most rows.
  const sheets = book.SheetNames.map(name =>
    XLSX.utils
      .sheet_to_json(book.Sheets[name], {
        header: 1,
        raw: true,
        defval: '',
        UTC: true,
      })
      .map(r => r.map(cellText)),
  );
  const rows = sheets.sort((a, b) => b.length - a.length)[0] ?? [];
  const at = rows.findIndex(isHeader);
  if (at < 0)
    return { csv: toCsv(rows.filter(r => r.some(Boolean))), balance: null };
  const { table, balance } = cleanTable(rows[at], rows.slice(at + 1));
  return { csv: toCsv(table), balance };
}

// ---- PDF -----------------------------------------------------------------

/**
 * Finds the table header, which may wrap over a few lines, and turns it into
 * columns: words stacked above each other (or touching) share a column.
 */
function findHeader(rows, from) {
  for (let i = from; i < rows.length; i++) {
    let block = [rows[i]];
    for (let j = i + 1; j < rows.length && j < i + 4; j++) {
      if (rows[j - 1].y - rows[j].y > 14) break;
      block.push(rows[j]);
    }
    // Keep the smallest run of lines that looks like a header.
    for (let n = 1; n <= block.length; n++) {
      const words = block.slice(0, n).flatMap(r => r.parts.map(p => p.s));
      if (words.some(w => normalizeDate(w))) break;
      if (
        words.some(w => HEADER_DATE.test(w)) &&
        words.some(w => HEADER_MONEY.test(w))
      ) {
        {
          // Take in the rest of a wrapped header (no dates or amounts).
          while (
            n < block.length &&
            !block[n].parts.some(
              p => normalizeDate(p.s) || /\d[\d,]*\.\d{2}\b/.test(p.s),
            )
          ) {
            n++;
          }
          block = block.slice(0, n);
          const cols = [];
          for (const p of block.flatMap(r => r.parts)) {
            const hit = cols.find(
              c => p.x < c.x + c.w + 4 && c.x < p.x + p.w + 4,
            );
            if (hit) {
              hit.words.push(p);
              const right = Math.max(hit.x + hit.w, p.x + p.w);
              hit.x = Math.min(hit.x, p.x);
              hit.w = right - hit.x;
            } else {
              cols.push({ x: p.x, w: p.w, words: [p] });
            }
          }
          cols.sort((x, y) => x.x - y.x);
          for (const c of cols) c.label = c.words.map(w => w.s).join(' ');
          return { cols, end: i + n };
        }
      }
    }
  }
  return null;
}

function columnFor(cols, part) {
  let best = 0;
  let bestScore = -Infinity;
  cols.forEach((c, i) => {
    const overlap =
      Math.min(c.x + c.w, part.x + part.w) - Math.max(c.x, part.x);
    const distance = Math.abs(c.x + c.w / 2 - (part.x + part.w / 2));
    const score = overlap > 0 ? 1000 + overlap : -distance;
    if (score > bestScore) [best, bestScore] = [i, score];
  });
  return best;
}

const isTextColumn = label =>
  !HEADER_DATE.test(label) &&
  !HEADER_MONEY.test(label) &&
  !/balance/i.test(label);

/** Drops page headers and footers: lines repeated at the same spot on most pages. */
function dropRepeatedLines(pages) {
  if (pages.length < 3) return pages;
  const key = r =>
    `${Math.round(r.y)}|${r.parts
      .map(p => p.s)
      .join(' ')
      .replace(/\d+/g, '#')}`;
  const counts = new Map();
  for (const rows of pages) {
    for (const k of new Set(rows.map(key)))
      counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  // Real headers and footers are on (nearly) every page.
  return pages.map(rows =>
    rows.filter(r => counts.get(key(r)) < pages.length * 0.9),
  );
}

export async function pdfToCsv(data, passwords = []) {
  let pages;
  try {
    pages = dropRepeatedLines(await pdfToRows(data, passwords));
  } catch (err) {
    if (err instanceof PdfPasswordError) throw new FilePasswordError();
    throw err;
  }

  // Every line under a table header, split into the header's columns.
  let cols = null;
  let header = null;
  const lines = [];
  const loose = []; // used when no header row is found
  pages.forEach((rows, page) => {
    for (const r of rows) {
      const text = r.parts.map(p => p.s).join(' ');
      if (normalizeDate(text)) {
        const amounts = r.parts
          .map(p => p.s)
          .filter(s => /\d[\d,]*\.\d{2}\b/.test(s));
        loose.push([text.match(DATE_RE)[0], text, ...amounts]);
      }
    }
    // A page may repeat the header; later pages may also have none.
    const found = findHeader(rows, 0);
    if (found) {
      cols = found.cols;
      header ??= cols.map(c => c.label);
    }
    if (!cols) return;
    for (const r of found ? rows.slice(found.end) : rows) {
      const cells = cols.map(() => []);
      let outside = false;
      for (const p of r.parts) {
        const i = columnFor(cols, p);
        // Text starting well left of its column is page text, not the table.
        if (isTextColumn(cols[i].label) && p.x < cols[i].x - 30) outside = true;
        cells[i].push(p.s);
      }
      const joined = cells.map(c => c.join(' '));
      const dateCells = cols
        .map((c, i) => (HEADER_DATE.test(c.label) ? joined[i] : ''))
        .filter(Boolean);
      lines.push({
        page,
        y: r.y,
        cells: joined,
        anchor: dateCells.some(c => normalizeDate(c)),
        // Text where a date belongs, but no date: a footer or a note.
        stray:
          outside ||
          (dateCells.length > 0 && !dateCells.some(c => normalizeDate(c))),
      });
    }
  });

  const txs = header ? groupLines(lines, cols) : [];
  if (txs.length > 0) {
    const { table, balance } = cleanTable(header, txs);
    return { csv: toCsv(table), balance };
  }
  if (loose.length === 0) return null;
  const width = Math.max(...loose.map(r => r.length));
  const looseHeader = [
    'Date',
    'Details',
    ...Array.from({ length: width - 2 }, (_, i) => `Amount ${i + 1}`),
  ];
  const { table, balance } = cleanTable(looseHeader, loose);
  return { csv: toCsv(table), balance };
}

/**
 * Joins each dated line with the wrapped description lines that belong to it.
 * Some banks wrap the description below the date line; others centre the
 * date line within the wrapped text.
 */
function groupLines(lines, cols) {
  const text = cols.map(c => isTextColumn(c.label));
  const first = lines.findIndex(l => l.anchor);
  if (first < 0) return [];
  const centred = lines
    .slice(0, first)
    .some(
      l =>
        l.page === lines[first].page && l.y - lines[first].y < 20 && !l.stray,
    );

  const txs = [];
  const add = (tx, l) => {
    l.cells.forEach((c, i) => {
      if (c && text[i]) tx.cells[i] = tx.cells[i] ? `${tx.cells[i]} ${c}` : c;
    });
  };

  if (!centred) {
    let current = null;
    for (const l of lines) {
      if (l.anchor) {
        current = { cells: [...l.cells], page: l.page, y: l.y };
        txs.push(current);
      } else if (
        !current ||
        l.stray ||
        (l.page === current.page && current.y - l.y > 60)
      ) {
        current = null;
      } else {
        add(current, l);
        [current.page, current.y] = [l.page, l.y];
      }
    }
    return txs.map(tx => tx.cells);
  }

  const anchors = lines
    .filter(l => l.anchor)
    .map(l => ({ ...l, cells: [...l.cells], parts: [] }));
  for (const l of lines) {
    if (l.anchor || l.stray) continue;
    const samePage = anchors.filter(a => a.page === l.page);
    if (samePage.length === 0) continue;
    const best = samePage.reduce((b, a) =>
      Math.abs(a.y - l.y) < Math.abs(b.y - l.y) ? a : b,
    );
    if (Math.abs(best.y - l.y) > 30) continue;
    best.parts.push(l);
  }
  return anchors.map(a => {
    const tx = { cells: a.cells.map((c, i) => (text[i] ? '' : c)) };
    for (const l of [a, ...a.parts].sort((x, y) => y.y - x.y)) add(tx, l);
    return tx.cells;
  });
}

/** Converts an uploaded statement to { csv, balance }, or null if nothing was found. */
export async function convertStatement(data, filename, passwords) {
  const ext = filename.split('.').pop()?.toLowerCase();
  if (data.subarray(0, 5).toString() === '%PDF-' || ext === 'pdf') {
    return pdfToCsv(data, passwords);
  }
  return excelToCsv(data, passwords);
}
