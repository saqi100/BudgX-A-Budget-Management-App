// Turns a (possibly password-protected) PDF into lines of text, top to bottom.
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

export class PdfPasswordError extends Error {}

async function open(data, password) {
  const task = getDocument({
    data: new Uint8Array(data),
    password,
    isEvalSupported: false,
    useSystemFonts: false,
    verbosity: 0,
  });
  try {
    return await task.promise;
  } catch (err) {
    if (err?.name === 'PasswordException') throw new PdfPasswordError();
    throw err;
  }
}

/** Tries no password, then each candidate. Returns rows of positioned text per page. */
export async function pdfToRows(data, passwords = []) {
  let doc;
  for (const password of [undefined, ...passwords]) {
    try {
      doc = await open(data, password);
      break;
    } catch (err) {
      if (!(err instanceof PdfPasswordError)) throw err;
    }
  }
  if (!doc) throw new PdfPasswordError('No saved password opens this PDF');

  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const { items } = await page.getTextContent();
    // Group text pieces into rows by their vertical position.
    const rows = [];
    for (const it of items) {
      if (!it.str?.trim()) continue;
      const [x, y] = [it.transform[4], it.transform[5]];
      let row = rows.find(r => Math.abs(r.y - y) < 3);
      if (!row) rows.push((row = { y, parts: [] }));
      row.parts.push({ x, w: it.width ?? 0, s: it.str.trim() });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) r.parts.sort((a, b) => a.x - b.x);
    pages.push(rows);
  }
  await doc.cleanup?.();
  await (doc.loadingTask ?? doc).destroy?.();
  return pages;
}

/** Tries no password, then each candidate. Returns lines of text, top to bottom. */
export async function pdfToLines(data, passwords = []) {
  const pages = await pdfToRows(data, passwords);
  return pages.flatMap(rows =>
    rows.map(r =>
      r.parts
        .map(t => t.s)
        .join(' ')
        .replace(/\s+/g, ' '),
    ),
  );
}
