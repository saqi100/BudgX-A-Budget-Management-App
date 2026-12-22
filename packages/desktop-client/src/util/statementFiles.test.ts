import { utils, write } from '@e965/xlsx';
import { describe, expect, it } from 'vitest';

import { readExcel } from './statementFiles';

describe('readExcel', () => {
  const sheet = utils.aoa_to_sheet([
    ['Date', 'Remarks', 'Debit', 'Ref'],
    [46331, 'Tea', 1250.5, 123456789012],
    ['05/11/2026', 'Bus', '1,040.00', ''],
  ]);
  sheet.A2.z = 'dd/mm/yyyy';
  const book = utils.book_new();
  utils.book_append_sheet(book, utils.aoa_to_sheet([['Dear customer']]));
  utils.book_append_sheet(book, sheet);

  it.each(['xlsx', 'biff8', 'ods'] as const)('reads %s', async bookType => {
    const [letter, rows] = await readExcel(
      write(book, { type: 'array', bookType }),
    );
    expect(letter).toEqual([['Dear customer']]);
    expect(rows).toEqual([
      ['Date', 'Remarks', 'Debit', 'Ref'],
      ['2026-11-05', 'Tea', '1250.50', '123456789012'],
      ['05/11/2026', 'Bus', '1,040.00', ''],
    ]);
  });

  it('leaves the dates of a web page named .xls alone', async () => {
    const page =
      '<table><tr><td>Date</td><td>Debit</td></tr><tr><td>05/11/2026</td><td>1,010.00</td></tr></table>';
    const [rows] = await readExcel(
      new TextEncoder().encode(page).buffer as ArrayBuffer,
    );
    expect(rows[1]).toEqual(['05/11/2026', '1,010.00']);
  });
});
