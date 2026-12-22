import { send } from '@actual-app/core/platform/client/connection';
import { currentDay } from '@actual-app/core/shared/months';
import { q } from '@actual-app/core/shared/query';
import { amountToInteger } from '@actual-app/core/shared/util';
import { useQueryClient } from '@tanstack/react-query';

import { payeeQueries } from '#payees';
import { aqlQuery } from '#queries/aqlQuery';
import { readExcel, readPdf } from '#util/statementFiles';
import { describeTable, readEntries } from '#util/statementImport';
import type {
  matchStatement,
  SavedRow,
  StatementLine,
  StatementTable,
} from '#util/statementImport';

// Some banks name a plain text table .xls or .txt.
const TABLE_TYPES = ['csv', 'tsv', 'txt', 'xls'];
const OTHER_TYPES = ['ofx', 'qfx', 'qif', 'xml'];
export const STATEMENT_TYPES = [
  'pdf',
  'xlsx',
  'ods',
  ...TABLE_TYPES,
  ...OTHER_TYPES,
];
const DELIMITERS = [',', '\t', ';', '|', '~'];

export type ReadStatement = {
  /** What the file is made of: a table, or entries that need no columns. */
  source: StatementTable | { lines: StatementLine[]; unread: number };
  saved: SavedRow[];
};

type ParsedLine = {
  date?: string | null;
  amount?: number | null;
  payee_name?: string | null;
  notes?: string | null;
  imported_id?: string | null;
};

export class StatementError extends Error {
  constructor(public reason: 'type' | 'table' | 'empty') {
    super(reason);
  }
}

/** What a file really is; banks also name web pages and plain text .xls. */
function kindOf(contents: ArrayBuffer, type: string) {
  const start = new TextDecoder('latin1')
    .decode(contents.slice(0, 1024))
    .replace(/^\u00ef\u00bb\u00bf/, '')
    .trimStart();
  if (start.startsWith('%PDF')) return 'pdf';
  if (start.startsWith('\u00d0\u00cf') || start.startsWith('PK')) {
    return 'excel';
  }
  if (start.startsWith('<') && TABLE_TYPES.includes(type)) return 'excel';
  if (TABLE_TYPES.includes(type)) return 'text';
  return OTHER_TYPES.includes(type) ? 'other' : null;
}

/** The likeliest of several readings of a file. */
function pickTable(readings: string[][][]) {
  const [best] = readings
    .map(describeTable)
    // One column is a file cut at the wrong character, not a table.
    .filter(table => table.names.length > 2)
    .sort(
      (a, b) =>
        Number(b.isDetected) - Number(a.isDetected) ||
        Number(b.columns.date != null) - Number(a.columns.date != null) ||
        b.body.length * b.names.length - a.body.length * a.names.length,
    );
  if (!best) throw new StatementError('table');
  return best;
}

async function readTable(filepath: string) {
  const readings: string[][][] = [];
  for (const delimiter of DELIMITERS) {
    const { errors, transactions = [] } = await send(
      'transactions-parse-file',
      { filepath, options: { hasHeaderRow: false, delimiter } },
    );
    if (errors.length === 0) {
      readings.push(transactions as unknown as string[][]);
    }
  }
  return pickTable(readings);
}

async function readOther(filepath: string, isDayFirst: boolean) {
  const { errors, transactions = [] } = await send('transactions-parse-file', {
    filepath,
    options: { fallbackMissingPayeeToMemo: true, importNotes: true },
  });
  if (errors.length > 0) throw new StatementError('table');
  const parsed = transactions as ParsedLine[];
  if (filepath.endsWith('.qif')) {
    // QIF dates come in the bank's own order, like those of a table.
    const { body, columns } = describeTable([
      ['Date', 'Amount', 'Description'],
      ...parsed.map(line => [
        line.date ?? '',
        String(line.amount ?? ''),
        line.payee_name || line.notes || '',
      ]),
    ]);
    return readEntries(body, columns, { isDayFirst, today: currentDay() });
  }
  const lines = parsed.flatMap(line =>
    line.date && line.amount
      ? [
          {
            date: line.date,
            amount: amountToInteger(line.amount),
            payee: line.payee_name || line.notes || '',
            bankId: line.imported_id || undefined,
          },
        ]
      : [],
  );
  return { lines, unread: parsed.length - lines.length };
}

/** Reads bank statements and adds their entries to an account. */
export function useStatementImport(accountId: string) {
  const queryClient = useQueryClient();

  const readStatement = async (
    file: File,
    isDayFirst: boolean,
    password?: string,
  ): Promise<ReadStatement> => {
    const type = file.name.split('.').pop()?.toLowerCase() ?? '';
    const contents = await file.arrayBuffer();
    const kind = kindOf(contents, type);
    let source: ReadStatement['source'];
    if (kind === 'pdf') {
      source = pickTable([await readPdf(contents, password)]);
    } else if (kind === 'excel') {
      source = pickTable(await readExcel(contents));
    } else if (kind) {
      const filename = `statement.${kind === 'text' ? 'csv' : type}`;
      await send('upload-file-web', { filename, contents });
      const filepath = `/uploads/${filename}`;
      source =
        kind === 'text'
          ? await readTable(filepath)
          : await readOther(filepath, isDayFirst);
    } else {
      throw new StatementError('type');
    }
    if ('lines' in source && source.lines.length === 0) {
      throw new StatementError('empty');
    }

    // Deleted entries too: they should not come back.
    const { data: saved } = (await aqlQuery(
      q('transactions')
        .filter({ account: accountId })
        .options({ splits: 'none' })
        .withDead()
        .select([
          'id',
          'date',
          'amount',
          'imported_id',
          'tombstone',
          'starting_balance_flag',
        ]),
    )) as { data: SavedRow[] };
    return { source, saved };
  };

  const saveStatement = async (
    fresh: ReturnType<typeof matchStatement>['fresh'],
    updates: ReturnType<typeof matchStatement>['updates'],
  ) => {
    const { errors = [] } = await send('transactions-import', {
      accountId,
      transactions: fresh.map(line => ({
        account: accountId,
        date: line.date,
        amount: line.amount,
        payee_name: line.payee,
        imported_payee: line.payee,
        imported_id: line.imported_id,
        notes: line.reference && `Ref ${line.reference}`,
        cleared: true,
        // Duplicates are already out; the looser built-in check would drop
        // equal payments a few days apart.
        forceAddTransaction: true,
      })),
      isPreview: false,
      extraUpdates: updates,
    });
    if (errors.length > 0) throw new Error(errors[0].message);
    void queryClient.invalidateQueries(payeeQueries.list());
  };

  return { readStatement, saveStatement };
}
