import { describe, expect, it } from 'vitest';

import {
  countBalanceGaps,
  describeTable,
  matchStatement,
  readEntries,
} from './statementImport';
import type { SavedRow, StatementLine } from './statementImport';

const options = { isDayFirst: true, today: '2026-12-21' };

/** Reads a table by the columns BudgX finds itself. */
function readStatementTable(rows: string[][], opts: typeof options) {
  const { body, columns, isDetected } = describeTable(rows);
  return isDetected ? readEntries(body, columns, opts) : null;
}

const line = (date: string, amount: number, payee = ''): StatementLine => ({
  date,
  amount,
  payee,
});

const saved = (row: Partial<SavedRow> & Pick<SavedRow, 'id'>): SavedRow => ({
  date: '2026-12-01',
  amount: 0,
  imported_id: null,
  tombstone: false,
  starting_balance_flag: false,
  ...row,
});

/** The rows an upload leaves behind, for uploading again on top. */
function upload(lines: StatementLine[], rows: SavedRow[]) {
  const { fresh, updates } = matchStatement(lines, rows);
  return [
    ...rows.map(row => ({ ...row, ...updates.find(u => u.id === row.id) })),
    ...fresh.map((l, i) => saved({ ...l, id: `${rows.length}-${i}` })),
  ];
}

describe('readStatementTable', () => {
  it('finds the table under the account details and skips totals', () => {
    const result = readStatementTable(
      [
        ['Statement of account'],
        ['Account No', '50100XXXX', 'From 01/11/2026'],
        [
          'Date',
          'Narration',
          'Chq./Ref.No.',
          'Value Dt',
          'Withdrawal Amt.',
          'Deposit Amt.',
          'Closing Balance',
        ],
        ['03/11/26', 'UPI-SWIGGY', '1', '03/11/26', '1,250.50', '', '98,749.5'],
        [
          '04/11/26',
          'SALARY',
          '2',
          '04/11/26',
          '',
          '1,25,000.00',
          '2,23,749.5',
        ],
        ['********', '', '', '', '', '', ''],
        ['Total', '', '', '', '1,250.50', '1,25,000.00', ''],
      ],
      options,
    );
    expect(result).toEqual({
      lines: [
        {
          ...line('2026-11-03', -125050, 'UPI-SWIGGY'),
          reference: '1',
          balance: 9874950,
        },
        {
          ...line('2026-11-04', 12500000, 'SALARY'),
          reference: '2',
          balance: 22374950,
        },
      ],
      unread: 0,
    });
  });

  it('reads one amount column with a Dr/Cr column or suffix', () => {
    const byColumn = readStatementTable(
      [
        ['Txn Date', 'Description', 'Amount (INR)', 'Dr / Cr'],
        ['05 Nov 2026', 'Rent', 'Rs.50', 'DR'],
        ['06 Nov 2026', 'Refund', '1,23,456', 'CR'],
      ],
      options,
    );
    expect(byColumn?.lines.map(l => l.amount)).toEqual([-5000, 12345600]);
    const bySuffix = readStatementTable(
      [
        ['Date', 'Transaction Details', 'Amount'],
        ['05/11/2026', 'Amazon', '499.00 Dr'],
        ['06/11/2026', 'Payment', '900.00 Cr'],
      ],
      options,
    );
    expect(bySuffix?.lines.map(l => l.amount)).toEqual([-49900, 90000]);
  });

  it('works out month-first dates from the whole file', () => {
    const result = readStatementTable(
      [
        ['Date', 'Description', 'Amount'],
        ['11/03/2026', 'A', '-1'],
        ['11/25/2026', 'B', '-2'],
      ],
      options,
    );
    expect(result?.lines.map(l => l.date)).toEqual([
      '2026-11-03',
      '2026-11-25',
    ]);
  });

  it('returns null without a date and amount column', () => {
    expect(
      readStatementTable(
        [
          ['a', 'b'],
          ['1', '2'],
        ],
        options,
      ),
    ).toBeNull();
  });
});

describe('describeTable', () => {
  it('names the columns of a file it does not understand', () => {
    const table = describeTable([
      ['My bank'],
      ['When', 'What', 'Paid', 'Got', 'Code'],
      ['', '', '', '', ''],
      ['01-11-2026', 'Tea', '10.00', '', 'X1'],
      ['02-11-2026', 'Pay', '', '500.00', 'X2'],
    ]);
    expect(table).toMatchObject({
      names: ['When', 'What', 'Paid', 'Got', 'Code'],
      samples: ['01-11-2026', 'Tea', '10.00', '500.00', 'X1'],
      isDetected: false,
    });
    const columns = {
      ...table.columns,
      payee: 1,
      debit: 2,
      credit: 3,
      reference: 4,
    };
    expect(columns.date).toBe(0);
    expect(readEntries(table.body, columns, options).lines).toEqual([
      { ...line('2026-11-01', -1000, 'Tea'), reference: 'X1' },
      { ...line('2026-11-02', 50000, 'Pay'), reference: 'X2' },
    ]);
  });

  it('works without any column names', () => {
    const table = describeTable([['01-11-2026', 'Tea', '-10.00']]);
    expect(table.names).toEqual(['', '', '']);
    expect(table.body).toHaveLength(1);
  });

  it('never takes a withdrawal column alone for signed amounts', () => {
    expect(
      describeTable([
        ['Date', 'Withdrawal Amt.', 'Balance'],
        ['01-11-2026', '10.00', '5.00'],
      ]).isDetected,
    ).toBe(false);
  });
});

describe('readEntries', () => {
  it('reads times, D/C letters, trailing minus and wrapped cells', () => {
    const { lines, unread } = readStatementTable(
      [
        ['Txn\nDate', 'Description', 'Amount', 'Type'],
        ['1 Nov\n2026', 'A', '1,000.00', 'D'],
        ['02/11/2026 14:05:11', 'B', '20.00', 'C'],
        ['03/11/2026', 'C', '30.00-', ''],
        ['03/11/2026', 'Opening balance', '', ''],
        ['99/99/2026', 'D', '30.00', ''],
      ],
      options,
    )!;
    expect(lines.map(l => [l.date, l.amount])).toEqual([
      ['2026-11-01', -100000],
      ['2026-11-02', 2000],
      ['2026-11-03', -3000],
    ]);
    expect(unread).toBe(1);
  });

  it('notices amounts that do not add up to the balance', () => {
    const rows = [
      ['Date', 'Debit', 'Credit', 'Balance'],
      ['01/11/2026', '10.00', '', '90.00 Cr'],
      ['02/11/2026', '100.00', '', '10.00 Dr'],
      ['03/11/2026', '', '50.00', '40.00 Cr'],
    ];
    const { lines } = readStatementTable(rows, options)!;
    expect(countBalanceGaps(lines)).toBe(0);
    expect(countBalanceGaps([...lines].reverse())).toBe(0);
    expect(countBalanceGaps([lines[0], lines[2]])).toBe(1);
    const swapped = lines.map(l => ({ ...l, amount: -l.amount }));
    expect(countBalanceGaps(swapped)).toBe(2);
  });
});

describe('matchStatement', () => {
  const november = [
    line('2026-11-03', -10000, 'Tea'),
    line('2026-11-03', -10000, 'Tea'),
    line('2026-11-28', -50000, 'Fuel'),
  ];

  it('adds nothing when the same statement is uploaded again', () => {
    const rows = upload(november, []);
    expect(rows).toHaveLength(3);
    expect(matchStatement(november, rows)).toEqual({
      fresh: [],
      known: 3,
      deleted: 0,
      updates: [],
    });
  });

  it('adds only the new part of a statement with overlapping dates', () => {
    const rows = upload(november, []);
    const { fresh, known } = matchStatement(
      [november[2], line('2026-12-01', -50000, 'Fuel')],
      rows,
    );
    expect(known).toBe(1);
    // The same amount three days later is a new payment, not a duplicate.
    expect(fresh.map(l => l.date)).toEqual(['2026-12-01']);
  });

  it('matches the same entry from another file type', () => {
    const rows = upload([{ ...november[2], bankId: 'FIT1' }], []);
    expect(matchStatement([november[2]], rows).fresh).toEqual([]);
  });

  it('ignores a bank id that every entry shares', () => {
    const rows = upload(
      november.map(l => ({ ...l, bankId: '0' })),
      [],
    );
    expect(rows).toHaveLength(3);
  });

  it('matches an entry added by hand once, for good', () => {
    const rows = upload(
      [line('2026-11-05', -10000)],
      [saved({ id: 'hand', date: '2026-11-04', amount: -10000 })],
    );
    expect(rows).toHaveLength(1);
    expect(
      matchStatement([line('2026-11-06', -10000)], rows).fresh,
    ).toHaveLength(1);
  });

  it('does not bring back a deleted entry or undo an edit', () => {
    const rows = upload(november, []).map((row, i) =>
      i === 0
        ? { ...row, tombstone: true }
        : { ...row, amount: row.amount - 1, date: '2026-10-01' },
    );
    expect(matchStatement(november, rows)).toMatchObject({
      fresh: [],
      known: 2,
      deleted: 1,
    });
  });

  it('knows an entry that was deleted and added back', () => {
    const [row] = upload([november[2]], []);
    const rows = [row, { ...row, id: 'old', tombstone: true }];
    for (const list of [rows, [...rows].reverse()]) {
      expect(matchStatement([november[2]], list)).toMatchObject({
        known: 1,
        deleted: 0,
      });
    }
  });

  it('keeps the balance now when older entries are added', () => {
    const opening = saved({
      id: 'open',
      date: '2026-12-01',
      amount: 500000,
      starting_balance_flag: true,
    });
    const total = (rows: SavedRow[]) => rows.reduce((s, r) => s + r.amount, 0);
    const once = upload(november, [opening]);
    expect(total(once)).toBe(500000);
    expect(total(upload([line('2026-12-05', -100)], once))).toBe(499900);
  });
});
