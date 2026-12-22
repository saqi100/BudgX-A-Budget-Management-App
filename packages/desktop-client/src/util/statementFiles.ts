import { pdfRows } from './pdfTable';
import type { PdfText } from './pdfTable';

const MAX_ROWS = 20_000;

/** A file that needs a password, or got the wrong one. */
export class LockedFileError extends Error {
  constructor(public reason: 'password' | 'wrongPassword' | 'lockedExcel') {
    super(reason);
  }
}

/** The rows of every sheet. Dates come out as yyyy-mm-dd. */
export async function readExcel(contents: ArrayBuffer): Promise<string[][][]> {
  const { read, SSF, utils } = await import('@e965/xlsx');
  let book: ReturnType<typeof read>;
  try {
    book = read(new Uint8Array(contents), {
      type: 'array',
      cellNF: true,
      // Text stays as the bank wrote it: 05/11 must not turn into 11 May.
      raw: true,
      sheetRows: MAX_ROWS,
    });
  } catch (error) {
    if (/password/i.test(String(error))) {
      throw new LockedFileError('lockedExcel');
    }
    throw error;
  }

  // Old Macs counted days from 1904.
  const date1904 = book.Workbook?.WBProps?.date1904;
  const pad = (part: number) => String(part).padStart(2, '0');
  return Object.values(book.Sheets).map(sheet => {
    for (const [address, cell] of Object.entries(sheet)) {
      if (address.startsWith('!') || cell.t !== 'n') continue;
      const { v: value, z: numberFormat } = cell;
      if (numberFormat && SSF.is_date(String(numberFormat))) {
        const { y, m, d } = SSF.parse_date_code(value, { date1904 });
        cell.v = `${y}-${pad(m)}-${pad(d)}`;
      } else {
        cell.v = Number.isInteger(value) ? String(value) : value.toFixed(2);
      }
      cell.t = 's';
      // Or the library would read the text as a date once more.
      delete cell.z;
      delete cell.w;
    }
    return utils
      .sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '' })
      .map(row => Array.from(row, cell => String(cell ?? '')));
  });
}

/** The table of entries in a PDF; empty for a scan, which has no text. */
export async function readPdf(
  contents: ArrayBuffer,
  password?: string,
): Promise<string[][]> {
  // The legacy build also runs on phones that are a few years old.
  const [pdfjs, { default: PdfWorker }] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker'),
  ]);
  const port = new PdfWorker();
  const worker = pdfjs.PDFWorker.create({ port });
  try {
    const pdf = await pdfjs.getDocument({
      data: new Uint8Array(contents),
      password,
      worker,
    }).promise;
    const pages: PdfText[][] = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const viewport = page.getViewport({ scale: 1 });
      const { items } = await page.getTextContent();
      pages.push(
        items.flatMap(item => {
          if (!('str' in item) || !item.str.trim()) return [];
          const [, , c, d, left, bottom] = item.transform;
          const [x, y] = viewport.convertToViewportPoint(left, bottom);
          return [
            {
              text: item.str,
              x,
              y,
              width: item.width,
              height: item.height || Math.hypot(c, d),
            },
          ];
        }),
      );
      page.cleanup();
    }
    return pdfRows(pages);
  } catch (error) {
    if (error instanceof pdfjs.PasswordException) {
      throw new LockedFileError(
        error.code === pdfjs.PasswordResponses.INCORRECT_PASSWORD
          ? 'wrongPassword'
          : 'password',
      );
    }
    throw error;
  } finally {
    worker.destroy();
    port.terminate();
  }
}
