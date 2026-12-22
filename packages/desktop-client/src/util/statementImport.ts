import { looselyParseAmount } from '@actual-app/core/shared/util';

import {
  dateFormats,
  parseDate,
} from '#components/modals/ImportTransactionsModal/utils';
import type { DateFormat } from '#components/modals/ImportTransactionsModal/utils';

/** One entry of a bank statement. Amounts are in cents, money out negative. */
export type StatementLine = {
  date: string;
  amount: number;
  payee: string;
  /** The bank's own id for the entry, when the file has one. */
  bankId?: string;
  /** Transaction id or cheque number, kept with the entry as a note. */
  reference?: string;
  /** The account's balance after this entry, when the file shows it. */
  balance?: number;
};

export const COLUMN_FIELDS = [
  'date',
  'payee',
  'debit',
  'credit',
  'amount',
  'type',
  'reference',
  'balance',
] as const;
export type ColumnField = (typeof COLUMN_FIELDS)[number];
/** Which column of the file holds what. */
export type StatementColumns = Record<ColumnField, number | null>;

export type StatementTable = {
  names: string[];
  /** The first value in each column, to tell them apart by. */
  samples: string[];
  columns: StatementColumns;
  body: string[][];
  /** Whether the file's own column names told what is what. */
  isDetected: boolean;
};

/** What is already saved in the account the statement belongs to. */
export type SavedRow = {
  id: string;
  date: string;
  amount: number;
  imported_id: string | null;
  tombstone: boolean;
  starting_balance_flag: boolean;
};

const HEADER_SEARCH_ROWS = 60;
const HAND_ADDED_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

const isTypeColumn = (name: string) =>
  /^(dr|cr|debit|credit)\s*[/|]\s*(dr|cr|debit|credit)|^(transaction |txn )?type$/i.test(
    name,
  );

const DATE_START =
  /^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/. ]+(\d{1,2}|[a-z]{3,9})\b|[a-z]{3,9} \d{1,2},? \d{4})/i;
export const isDateLike = (text: string) => DATE_START.test(text.trim());

function findColumns(header: string[]): StatementColumns {
  const names = Array.from(header, name =>
    String(name ?? '')
      .replace(/\s+/g, ' ')
      .trim(),
  );
  const find = (test: (name: string) => boolean) => {
    const index = names.findIndex(test);
    return index === -1 ? null : index;
  };
  const isDate = (name: string) => /\b(date|dt)\b/i.test(name);
  // "Withdrawal (Dr) / Deposit (Cr)": one column of amounts for both.
  const isBoth = (name: string) =>
    /withdrawal.*deposit|debit.*credit|deposit.*withdrawal|credit.*debit/i.test(
      name,
    ) && !isTypeColumn(name);
  const isSide = (name: string, side: RegExp) =>
    side.test(name) &&
    !isTypeColumn(name) &&
    !isBoth(name) &&
    !/\bcard\b/i.test(name);
  const isDebit = (name: string) =>
    isSide(name, /^(debit|withdrawal|dr\b|money out|paid out|outflow)/i);
  const isCredit = (name: string) =>
    isSide(name, /^(credit|deposit|cr\b|money in|paid in|inflow)/i);

  const debit = find(isDebit);
  const credit = find(isCredit);
  const hasSides = debit != null && credit != null;
  return {
    date: find(n => isDate(n) && !/value/i.test(n)) ?? find(isDate),
    payee:
      find(n => /narration|description|particulars/i.test(n)) ??
      find(n => /payee|merchant|details|remarks/i.test(n)),
    debit,
    credit,
    amount: hasSides
      ? null
      : find(
          n =>
            isBoth(n) ||
            (/\b(amount|amt)\b/i.test(n) &&
              !/balance/i.test(n) &&
              !isDebit(n) &&
              !isCredit(n)),
        ),
    type: hasSides ? null : find(isTypeColumn),
    reference: find(
      n =>
        /\b(ref|reference|utr|rrn|chq|cheque)\b|\bid$/i.test(n) && !isDate(n),
    ),
    balance: find(n => /\bbalance\b/i.test(n)),
  };
}

const isComplete = ({ date, debit, credit, amount }: StatementColumns) =>
  date != null && (amount != null || (debit != null && credit != null));

/**
 * Finds the table in a file. Banks put the account's details above it, so the
 * row with the column names is searched for. Without one that says enough, the
 * names are taken from just above the first row that looks like an entry, for
 * the person to say what is what.
 */
export function describeTable(rows: string[][]): StatementTable {
  let header = rows
    .slice(0, HEADER_SEARCH_ROWS)
    .findIndex(row => isComplete(findColumns(row)));
  const isDetected = header !== -1;
  if (!isDetected) {
    const isEntry = (row: string[]) =>
      row.some(isDateLike) &&
      row.some(cell => !isDateLike(cell) && parseCell(cell) != null);
    // -1 (no names) when the very first row is an entry, or none is.
    header = rows.findIndex(isEntry) - 1;
    while (header > 0 && rows[header].every(cell => !cell.trim())) header--;
    header = Math.max(header, -1);
  }
  const body = rows.slice(header + 1);
  const width = body.reduce((max, row) => Math.max(max, row.length), 0);
  const names = Array.from({ length: width }, (_, i) =>
    (rows[header]?.[i] ?? '').replace(/\s+/g, ' ').trim(),
  );
  const samples = names.map(
    (_, i) => body.find(row => row[i]?.trim())?.[i].trim() ?? '',
  );
  const columns = findColumns(names);
  if (columns.date == null) {
    const index = samples.findIndex(isDateLike);
    columns.date = index === -1 ? null : index;
  }
  return { names, samples, columns, body, isDetected };
}

function parseCell(cell: string | undefined) {
  // Without the currency word: the dot of "Rs.50" is not a decimal point.
  const text = String(cell ?? '')
    .trim()
    .replace(/^(rs\.?|inr|₹)\s*/i, '');
  const value = /\d/.test(text) ? looselyParseAmount(text) : null;
  if (value == null) return null;
  // Some banks write the minus at the end.
  return Math.round((/\d\s*-$/.test(text) ? -Math.abs(value) : value) * 100);
}

/** The amount with the sign a "Dr" or "Cr" next to it asks for. */
function parseSigned(cell: string, type = '') {
  const value = parseCell(cell);
  if (value == null) return null;
  const side = `${type} ${cell.replace(/\d/g, ' ')}`;
  if (/\b(dr?|debit|withdrawal)\b/i.test(side)) return -Math.abs(value);
  if (/\b(cr?|credit|deposit)\b/i.test(side)) return Math.abs(value);
  return value;
}

/** Day and month order is guessed from all dates, never from a single one. */
function pickDateFormat(dates: string[], isDayFirst: boolean, today: string) {
  const latest = new Date(Date.parse(today) + 7 * DAY_MS)
    .toISOString()
    .slice(0, 10);
  const read = (text: string, format: DateFormat) => {
    const day = text.replace(/[ T,]+\d{1,2}:\d{2}.*$/s, '');
    const date = /\d/.test(day) ? parseDate(day, format) : null;
    return date && /^(19|20)\d\d-\d\d-\d\d$/.test(date) && date <= latest
      ? date
      : null;
  };
  // On a tie: a full year first, then the person's own order. A two-digit
  // year in front is rare, and any "03/11/26" could be read that way.
  const rank = (format: string) =>
    format.startsWith('yyyy')
      ? 0
      : format.startsWith('yy')
        ? 3
        : format.startsWith('dd') === isDayFirst
          ? 1
          : 2;
  const best = dateFormats
    .map(({ format }) => ({
      format,
      count: dates.filter(text => read(text, format)).length,
    }))
    .sort((a, b) => b.count - a.count || rank(a.format) - rank(b.format))[0];
  return (text: string) => read(text, best.format);
}

/**
 * Reads the entries of a table by the given columns, in the file's order.
 * Rows without a date, such as totals, are left out.
 */
export function readEntries(
  body: string[][],
  columns: StatementColumns,
  { isDayFirst, today }: { isDayFirst: boolean; today: string },
): { lines: StatementLine[]; unread: number } {
  const { date, amount, debit, credit, type, payee, reference, balance } =
    columns;
  const amountColumns = [debit, credit, amount].filter(i => i != null);
  if (date == null || amountColumns.length === 0) {
    return { lines: [], unread: 0 };
  }
  const text = (row: string[], index: number | null) =>
    index == null ? '' : (row[index] ?? '').replace(/\s+/g, ' ').trim();

  const toDate = pickDateFormat(
    body.map(row => text(row, date)),
    isDayFirst,
    today,
  );

  const lines: StatementLine[] = [];
  let unread = 0;
  for (const row of body) {
    const day = toDate(text(row, date));
    const hasAmount = amountColumns.some(i => /[1-9]/.test(row[i] ?? ''));
    // Something with an amount but no readable date deserves a mention; a
    // dated row without one, such as the opening balance, does not.
    const value =
      amount == null
        ? Math.abs(parseCell(text(row, credit)) ?? 0) -
          Math.abs(parseCell(text(row, debit)) ?? 0)
        : parseSigned(text(row, amount), text(row, type));
    if (!day || !value) {
      if (hasAmount && /^\d/.test(text(row, date))) unread++;
      continue;
    }
    const ref = text(row, reference);
    lines.push({
      date: day,
      amount: value,
      payee: text(row, payee),
      // Nothing but zeros or dashes means there is none.
      ...(/[1-9a-z]/i.test(ref) && { reference: ref }),
      ...(balance != null && {
        balance: parseSigned(text(row, balance)) ?? undefined,
      }),
    });
  }
  return { lines, unread };
}

/**
 * How many amounts do not lead from one balance in the file to the next. Any
 * at all means a wrong column or a missed row.
 */
export function countBalanceGaps(lines: StatementLine[]) {
  let oldestFirst = 0;
  let newestFirst = 0;
  for (let i = 1; i < lines.length; i++) {
    const [before, after] = [lines[i - 1], lines[i]];
    if (before.balance == null || after.balance == null) continue;
    const change = after.balance - before.balance;
    if (change !== after.amount) oldestFirst++;
    if (-change !== before.amount) newestFirst++;
  }
  return Math.min(oldestFirst, newestFirst);
}

/**
 * Gives every line an id that is the same in every statement containing it:
 * the bank's own, or else its date, amount and place among equal lines.
 */
function withIds(lines: StatementLine[]) {
  const bankIds = new Map<string, number>();
  for (const { bankId } of lines) {
    if (bankId) bankIds.set(bankId, (bankIds.get(bankId) ?? 0) + 1);
  }
  const seen = new Map<string, number>();
  return lines.map(line => {
    const key = `${line.date}:${line.amount}`;
    const nth = (seen.get(key) ?? 0) + 1;
    seen.set(key, nth);
    // Some banks repeat one id for every entry; that tells nothing.
    const isOwnId = line.bankId && bankIds.get(line.bankId) === 1;
    return {
      ...line,
      imported_id: isOwnId ? line.bankId! : `statement:${key}:${nth}`,
    };
  });
}

/**
 * Splits a statement into new lines and ones already saved. Every saved entry
 * answers for one line only, so two equal payments stay two.
 */
export function matchStatement(lines: StatementLine[], saved: SavedRow[]) {
  const used = new Set<string>();
  const updates: Array<{ id: string; imported_id?: string; amount?: number }> =
    [];
  // Deleted entries count here, so that they do not come back unasked. One
  // that was added again after all goes before its deleted copy.
  const byImportedId = new Map(
    [...saved]
      .sort((a, b) => Number(b.tombstone) - Number(a.tombstone))
      .flatMap(row =>
        row.imported_id ? [[row.imported_id, row] as const] : [],
      ),
  );
  const live = saved.filter(
    row => !row.tombstone && !row.starting_balance_flag,
  );

  let rest = withIds(lines);
  const claim = (
    find: (line: (typeof rest)[number]) => SavedRow | undefined,
  ) => {
    rest = rest.filter(line => {
      const row = find(line);
      if (!row) return true;
      used.add(row.id);
      if (!row.imported_id) {
        // From now on this entry answers for this line only.
        updates.push({ id: row.id, imported_id: line.imported_id });
      }
      return false;
    });
  };

  claim(line => {
    const row = byImportedId.get(line.imported_id);
    return row && !used.has(row.id) ? row : undefined;
  });
  claim(line =>
    live.find(
      row =>
        !used.has(row.id) &&
        row.date === line.date &&
        row.amount === line.amount,
    ),
  );
  // Entries added by hand are often dated a day or two off.
  const daysApart = (row: SavedRow, line: StatementLine) =>
    Math.abs(Date.parse(row.date) - Date.parse(line.date)) / DAY_MS;
  claim(
    line =>
      live
        .filter(
          row =>
            !used.has(row.id) &&
            !row.imported_id &&
            row.amount === line.amount &&
            daysApart(row, line) <= HAND_ADDED_DAYS,
        )
        .sort((a, b) => daysApart(a, line) - daysApart(b, line))[0],
  );

  // The balance typed in when the account was added already includes older
  // entries. Adding them must not change what is in the account now.
  const opening = saved.find(
    row => row.starting_balance_flag && !row.tombstone,
  );
  const included = opening
    ? rest
        .filter(line => line.date <= opening.date)
        .reduce((sum, line) => sum + line.amount, 0)
    : 0;
  if (opening && included !== 0) {
    updates.push({ id: opening.id, amount: opening.amount - included });
  }

  const deleted = saved.filter(row => row.tombstone && used.has(row.id)).length;
  return {
    fresh: rest,
    known: lines.length - rest.length - deleted,
    /** Lines whose entry was deleted, by hand or with Undo. */
    deleted,
    updates,
  };
}
