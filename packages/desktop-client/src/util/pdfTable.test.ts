import { describe, expect, it } from 'vitest';

import { pdfRows } from './pdfTable';
import type { PdfText } from './pdfTable';

const CHAR = 4;

/** Text starting at x, or ending there when it is a right-aligned number. */
const put = (y: number, text: string, x: number, isRight = false): PdfText => ({
  text,
  x: isRight ? x - text.length * CHAR : x,
  y,
  width: text.length * CHAR,
  height: 8,
});

const header = (y: number) => [
  put(y, 'Date', 30),
  put(y, 'Narration', 100),
  put(y, 'Withdrawal', 350, true),
  put(y + 9, 'Amt.', 350, true),
  put(y, 'Deposit Amt.', 420, true),
  put(y, 'Balance', 500, true),
];

describe('pdfRows', () => {
  it('rebuilds a table with wrapped cells over several pages', () => {
    const rows = pdfRows([
      [
        put(20, 'Statement 01/11/2026 to 30/11/2026 limit 5.00', 30),
        ...header(60),
        put(90, '3 Nov', 30),
        put(99, '2026', 30),
        put(90, 'UPI SHOP', 100),
        put(99, 'PAID', 100),
        put(90, '1,250.50', 350, true),
        put(90, '8,749.50', 500, true),
        put(200, 'Page 1', 30),
      ],
      [
        ...header(60),
        put(90, '4 Nov 2026', 30),
        put(90, 'SALARY', 100),
        put(90, '50.00', 420, true),
        put(90, '8,799.50', 500, true),
        put(120, 'Total', 100),
        put(120, '1,250.50', 350, true),
      ],
    ]);
    expect(rows).toEqual([
      ['Date', 'Narration', 'Withdrawal Amt.', 'Deposit Amt.', 'Balance'],
      ['3 Nov 2026', 'UPI SHOP PAID', '1,250.50', '', '8,749.50'],
      ['4 Nov 2026', 'SALARY', '', '50.00', '8,799.50'],
    ]);
  });

  it('keeps a column no entry uses', () => {
    const [names, entry] = pdfRows([
      [
        ...header(60),
        put(90, '03/11/2026', 30),
        put(90, 'TEA', 100),
        put(90, '10.00', 350, true),
        put(90, '90.00', 500, true),
      ],
    ]);
    expect(names).toContain('Deposit Amt.');
    expect(entry).toEqual(['03/11/2026', 'TEA', '10.00', '', '90.00']);
  });

  it('finds nothing in a letter or a scan', () => {
    expect(pdfRows([[put(20, 'Dear customer', 30)], []])).toEqual([]);
  });
});
