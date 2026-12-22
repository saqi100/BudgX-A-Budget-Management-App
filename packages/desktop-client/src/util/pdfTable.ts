import { isDateLike } from './statementImport';

/** A piece of text on a PDF page, measured from its top left corner. */
export type PdfText = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

type Cell = { text: string; left: number; right: number };
type Line = { y: number; height: number; cells: Cell[] };
type Column = { left: number; right: number };

const AMOUNT =
  /^(₹|rs\.?|inr)?\s*[-+(]?\s*\d[\d,]*\.\d{1,2}\s*\)?\s*[-+]?\s*\(?(dr|cr)?\.?\)?$/i;
const isAmount = (text: string) => AMOUNT.test(text.trim());
const FULL_DATE =
  /^(\d{1,2}[-/. ](\d{1,2}|[a-z]{3,9})[-/., ]+\d{2,4}|\d{4}-\d{1,2}-\d{1,2})$/i;
const HEADER_WORD =
  /\b(date|dt|narration|description|particulars|details|remarks|debits?|credits?|withdrawals?|deposits?|dr|cr|amount|amt|balance|ref|reference|cheque|chq|type)\b/i;

/** Puts words on one line together, and into cells by the gaps between them. */
function toLines(page: PdfText[]): Line[] {
  const words = page
    // Some files draw a whole row as one text, spaced out with blanks.
    .flatMap(item => {
      const perLetter = item.width / Math.max(1, item.text.length);
      return [...item.text.matchAll(/\S+(?: \S+)*/g)].map(match => ({
        ...item,
        text: match[0],
        x: item.x + match.index * perLetter,
        width: match[0].length * perLetter,
      }));
    })
    .sort((a, b) => a.y - b.y || a.x - b.x);

  const rows: Array<{ y: number; height: number; words: PdfText[] }> = [];
  for (const word of words) {
    const row = rows.at(-1);
    if (row && word.y - row.y < row.height * 0.4) {
      row.words.push(word);
    } else {
      rows.push({ y: word.y, height: word.height, words: [word] });
    }
  }

  return rows.map(({ y, height, words: inRow }) => {
    const cells: Cell[] = [];
    for (const word of inRow.sort((a, b) => a.x - b.x)) {
      const last = cells.at(-1);
      const gap = last ? word.x - last.right : Infinity;
      // Narrow gaps are spaces, except next to a finished date or amount.
      const isApart =
        !last ||
        gap > height * 0.45 ||
        (gap > height * 0.15 &&
          (FULL_DATE.test(last.text) ||
            (isAmount(last.text) && !/^\(?(dr|cr)\b/i.test(word.text))));
      if (isApart) {
        cells.push({
          text: word.text,
          left: word.x,
          right: word.x + word.width,
        });
      } else {
        last.text += (gap > height * 0.08 ? ' ' : '') + word.text;
        last.right = Math.max(last.right, word.x + word.width);
      }
    }
    return { y, height, cells };
  });
}

const isEntry = (line: Line) =>
  line.cells.slice(0, 3).some(cell => isDateLike(cell.text)) &&
  line.cells.some(cell => isAmount(cell.text));

const overlap = (a: Column, b: Column) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left);

/** The column a cell shares most with, or else the nearest one. */
function columnOf(cell: Column, columns: Column[]) {
  let best = 0;
  columns.forEach((column, i) => {
    if (overlap(cell, column) > overlap(cell, columns[best])) best = i;
  });
  return best;
}

/** The names above a page's first entry; they may take up several lines. */
function findHeader(lines: Line[]) {
  const first = lines.findIndex(isEntry);
  const above = lines.slice(0, first === -1 ? undefined : first);
  const score = (line: Line) =>
    line.cells.filter(
      cell => cell.text.length < 40 && HEADER_WORD.test(cell.text),
    ).length;
  let main = -1;
  above.forEach((line, i) => {
    if (score(line) >= Math.max(3, main === -1 ? 0 : score(above[main]))) {
      main = i;
    }
  });
  if (main === -1) {
    // Unknown names; still worth showing when the columns are chosen by hand.
    const last = above.at(-1);
    if (first < 1 || !last || last.cells.length < 3) return null;
    return { names: last.cells, end: above.length - 1 };
  }
  const isNear = (a: Line, b: Line) =>
    Math.abs(a.y - b.y) <= 1.7 * Math.max(a.height, b.height);
  let from = main;
  let to = main;
  while (from > 0 && isNear(above[from - 1], above[from])) from--;
  while (to < above.length - 1 && isNear(above[to], above[to + 1])) to++;

  // Group the lines' words by the main line's names.
  const names = above[main].cells.map(cell => ({ ...cell }));
  for (const line of above.slice(from, to + 1)) {
    if (line === above[main]) continue;
    for (const cell of line.cells) {
      const name = names.find(n => overlap(n, cell) > 0);
      if (!name) {
        if (HEADER_WORD.test(cell.text)) names.push({ ...cell });
        continue;
      }
      name.text =
        line.y < above[main].y
          ? `${cell.text} ${name.text}`
          : `${name.text} ${cell.text}`;
      name.left = Math.min(name.left, cell.left);
      name.right = Math.max(name.right, cell.right);
    }
  }
  names.sort((a, b) => a.left - b.left);
  return { names, end: to };
}

/**
 * Rebuilds the table of a PDF statement from where its words are. The first
 * row holds the column names. Empty when no line has both a date and an
 * amount.
 */
export function pdfRows(pages: PdfText[][]): string[][] {
  let names: Cell[] = [];
  const bodies = pages.map(page => {
    const lines = toLines(page);
    const header = findHeader(lines);
    if (header && names.length === 0) names = header.names;
    return header ? lines.slice(header.end + 1) : lines;
  });
  const entries = bodies.flat().filter(isEntry);
  if (entries.length === 0) return [];

  // Columns are where the entries have ink, with blank strips between.
  const merged: Column[] = [];
  for (const cell of entries
    .flatMap(line => line.cells)
    .sort((a, b) => a.left - b.left)) {
    const last = merged.at(-1);
    if (last && cell.left <= last.right + 0.5) {
      last.right = Math.max(last.right, cell.right);
    } else {
      merged.push({ left: cell.left, right: cell.right });
    }
  }

  // A long text can bridge two columns; their names tell them apart again.
  const columns = merged.flatMap(column => {
    const inside = names.filter(name => {
      const middle = (name.left + name.right) / 2;
      return middle > column.left && middle < column.right;
    });
    if (inside.length < 2) return [column];
    return inside.map((name, i) => ({
      left: i === 0 ? column.left : (inside[i - 1].right + name.left) / 2,
      right:
        i === inside.length - 1
          ? column.right
          : (name.right + inside[i + 1].left) / 2,
    }));
  });

  const titles = new Map<Column, string>();
  const loose = names.filter(name => {
    const column = columns[columnOf(name, columns)];
    if (overlap(name, column) <= 0 || titles.has(column)) return true;
    titles.set(column, name.text);
    return false;
  });
  for (const name of loose) {
    // Between its neighbours there may be a column without a name yet, when
    // numbers sit right and names left. If not, no entry uses this one.
    const before = columns.filter(c => titles.has(c) && c.left < name.left);
    const after = columns.filter(c => titles.has(c) && c.left > name.left);
    const from = Math.max(...before.map(c => c.right), -Infinity);
    const to = Math.min(...after.map(c => c.left), Infinity);
    const nameless = columns.find(
      c => !titles.has(c) && c.left >= from && c.right <= to,
    );
    if (nameless) {
      titles.set(nameless, name.text);
    } else {
      const column = { left: name.left, right: name.right };
      columns.push(column);
      titles.set(column, name.text);
    }
  }
  columns.sort((a, b) => a.left - b.left);

  const rows = [columns.map(column => titles.get(column) ?? '')];
  for (const lines of bodies) {
    let entry: string[] | null = null;
    let previous: Line | null = null;
    for (const line of lines) {
      if (isEntry(line)) {
        entry = columns.map(() => '');
        rows.push(entry);
      } else if (
        !entry ||
        !previous ||
        line.y - previous.y > 1.8 * Math.max(line.height, previous.height) ||
        line.cells.some(cell => isAmount(cell.text))
      ) {
        // Not the rest of the entry above: a footer, a total, a new section.
        entry = null;
        continue;
      }
      for (const cell of line.cells) {
        const i = columnOf(cell, columns);
        entry[i] = entry[i] ? `${entry[i]} ${cell.text}` : cell.text;
      }
      previous = line;
    }
  }
  return rows;
}
