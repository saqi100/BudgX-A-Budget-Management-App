// Best-effort reader for loan statements / repayment schedules. Lenders lay
// these out very differently, so every field is optional and the user
// confirms the values in the Loans tab before saving.
import { monthNum, toPaise, ymd } from './util.js';

const LENDERS = [
  'HDFC',
  'ICICI',
  'SBI',
  'Axis',
  'Kotak',
  'HSBC',
  'Bajaj',
  'Tata Capital',
  'IDFC',
  'Federal',
  'Yes Bank',
  'IndusInd',
  'Bank of Baroda',
  'Canara',
  'Punjab National',
  'Union Bank',
  'LIC Housing',
  'Aditya Birla',
  'Fullerton',
  'Muthoot',
  'Hero FinCorp',
  'L&T Finance',
  'Poonawalla',
  'Navi',
  'Cholamandalam',
];

/** Escapes text for use inside a RegExp ("L&T", "Bank (India)", "A.B."). */
export function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** A lender's name as a whole word, ignoring case. */
function lenderPattern(name) {
  return new RegExp(`(?<![\\w])${escapeRegExp(name)}(?![\\w])`, 'i');
}

const NUM = '(?:Rs\\.?|INR|₹|`|C)?\\s*([\\d,]+(?:\\.\\d{1,2})?)';

/** Number on the label's line, or on the next line. */
function valueAfter(lines, label, re = new RegExp(NUM)) {
  for (const [i, l] of lines.entries()) {
    const at = l.search(label);
    if (at < 0) continue;
    const rest = l.slice(at).replace(label, '');
    const m = rest.match(re) ?? lines[i + 1]?.match(re);
    if (m) return m;
  }
  return null;
}

function dateAfter(lines, label) {
  const m = valueAfter(
    lines,
    label,
    /(\d{1,2})[/\-. ](\d{1,2}|[A-Za-z]{3,9})[/\-. ,]+(\d{2,4})/,
  );
  if (!m) return null;
  return ymd(m[3], /\d/.test(m[2]) ? m[2] : monthNum(m[2]), m[1]);
}

export function parseLoanStatement(lines) {
  const text = lines.join('\n');
  const lender = LENDERS.find(n => lenderPattern(n).test(text));
  const money = label => {
    const m = valueAfter(lines, label);
    const v = m && toPaise(m[1]);
    return v && v >= 100 ? v : null; // ignore stray small numbers
  };
  const account = valueAfter(
    lines,
    /Loan\s*(?:A\/c|Account)?\s*(?:No\.?|Number)\s*:?/i,
    /([A-Z0-9]*\d{4})\b/i,
  );
  const rate = valueAfter(
    lines,
    /(?:Rate of Interest|Interest Rate|ROI)\s*(?:\(.*?\))?\s*:?/i,
    /(\d{1,2}(?:\.\d{1,4})?)\s*%?/,
  );
  const tenure = valueAfter(
    lines,
    /(?:Tenure|Loan Term|Term|No\.? of (?:EMIs|Installments))\s*(?:\(.*?\))?\s*:?/i,
    /(\d{1,3})\s*(months?|years?|yrs?)?/i,
  );
  const tenureMonths = tenure
    ? Number(tenure[1]) * (/^y/i.test(tenure[2] ?? '') ? 12 : 1)
    : null;

  return {
    lender: lender ?? null,
    accountLast4: account ? account[1].slice(-4) : null,
    principal: money(
      /(?:Loan Amount|Sanctioned Amount|Amount Financed|Disbursed Amount|Amount Disbursed)\s*:?/i,
    ),
    outstanding: money(
      /(?:Principal Outstanding|Outstanding Principal|Principal O\/S|POS|Total Outstanding|Balance Principal|Outstanding Amount)\s*:?/i,
    ),
    emi: money(/(?:EMI Amount|Instal?lment Amount|EMI)\s*:?/i),
    ratePercent: rate ? Number(rate[1]) : null,
    tenureMonths,
    startDate: dateAfter(
      lines,
      /(?:First EMI Date|EMI Start Date|Disbursal Date|Disbursement Date|Loan Start Date)\s*:?/i,
    ),
    nextDueDate: dateAfter(
      lines,
      /(?:Next EMI Date|Next Due Date|Due Date)\s*:?/i,
    ),
  };
}
