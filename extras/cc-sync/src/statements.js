// Parses credit card statement text (lines from pdf.js) into a summary and
// transactions. Amounts are paise: negative = spend, positive = payment/refund.
import { monthNum, tidyPayee, toPaise, ymd } from './util.js';

const AMT = '([\\d,]+\\.\\d{2})';
const MON = '(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*';

function find(lines, re) {
  for (const l of lines) {
    const m = l.match(re);
    if (m) return m;
  }
  return null;
}

/** Value on the first line after the line that matches `label`. */
function after(lines, label, re) {
  const i = lines.findIndex(l => label.test(l));
  if (i < 0) return null;
  for (const l of lines.slice(i, i + 4)) {
    const m = l.match(re);
    if (m) return m;
  }
  return null;
}

const HDFC = {
  issuer: 'HDFC',
  detect: text => /HDFC Bank Credit Card/i.test(text),
  parse(lines) {
    const card = find(lines, /Credit Card No\.?\s*\d{6}X+(\d{4})/i);
    const name = find(lines, /^(.*?HDFC Bank Credit Card) Statement/i);
    const due = find(lines, new RegExp(`C\\s*${AMT}\\s+(\\d{1,2}) ${MON},? (\\d{4})$`, 'i'));
    const totals = find(lines, new RegExp(`=\\s*C\\s*${AMT}`));
    const stmt = find(lines, new RegExp(`Statement Date\\s+(\\d{1,2}) ${MON},? (\\d{4})`, 'i'));
    const tx = [];
    const re = new RegExp(`^(\\d{2})\\/(\\d{2})\\/(\\d{4})\\|?\\s*(?:\\d{2}:\\d{2})?\\s*(.*?)\\s*(\\+\\s*)?C\\s*${AMT}(?:\\s+l)?$`);
    for (const [i, l] of lines.entries()) {
      const m = l.match(re);
      if (!m) continue;
      // A long description wraps onto the line above.
      const desc =
        m[4].replace(/\s*\+\s*\d+$/, '') || // trailing reward coins
        (lines[i - 1] ?? '').replace(/\s*\(Ref#.*$/, '');
      tx.push({
        date: ymd(m[3], m[2], m[1]),
        payee: tidyPayee(desc.replace(/^EMI\s+/, '')),
        notes: /^EMI\s/.test(desc) ? 'EMI' : undefined,
        amount: (m[5] ? 1 : -1) * toPaise(m[6]),
      });
    }
    return {
      last4: card?.[1],
      cardName: name?.[1],
      statementDate: stmt && ymd(stmt[3], stmt[2], stmt[1]),
      dueDate: due && ymd(due[4], due[3], due[2]),
      minDue: due && toPaise(due[1]),
      totalDue: totals && toPaise(totals[1]),
      transactions: tx,
    };
  },
};

const ICICI = {
  issuer: 'ICICI',
  detect: text => /ICICI Bank/i.test(text) && /CREDIT CARD STATEMENT/i.test(text),
  parse(lines) {
    const card = find(lines, /\b\d{4}X{8}(\d{4})\b/);
    const name = find(lines, /^(.*?ICICI Bank Credit Card)/i);
    const stmt = after(lines, /^STATEMENT DATE/i, new RegExp(`${MON} (\\d{1,2}), (\\d{4})`, 'i'));
    const due = after(lines, /^PAYMENT DUE DATE/i, new RegExp(`${MON} (\\d{1,2}), (\\d{4})`, 'i'));
    const total = after(lines, /^Total Amount due/i, new RegExp(`^\\W*${AMT}$`));
    const min = after(lines, /^Minimum Amount due/i, new RegExp(`^\\W*${AMT}$`));
    const tx = [];
    const re = new RegExp(`(?:^|\\s)(\\d{2})\\/(\\d{2})\\/(\\d{4})\\s+\\d{6,}\\s+(.+?)\\s+-?\\d+\\s+(?:[A-Z]{3}\\s+[\\d,.]+\\s+)?${AMT}(\\s*CR)?$`);
    for (const l of lines) {
      const m = l.match(re);
      if (!m) continue;
      tx.push({
        date: ymd(m[3], m[2], m[1]),
        payee: tidyPayee(m[4].replace(/\s+[A-Z]+ IN$/, '')),
        amount: (m[6] ? 1 : -1) * toPaise(m[5]),
      });
    }
    return {
      last4: card?.[1],
      cardName: name?.[1]?.replace(/ Statement.*$/i, ''),
      statementDate: stmt && ymd(stmt[3], stmt[1], stmt[2]),
      dueDate: due && ymd(due[3], due[1], due[2]),
      totalDue: total && toPaise(total[1]),
      minDue: min && toPaise(min[1]),
      transactions: tx,
    };
  },
};

const HSBC = {
  issuer: 'HSBC',
  detect: text => /HSBC/.test(text) && /PURCHASES|NET OUTSTANDING/i.test(text),
  parse(lines) {
    const card = find(lines, /\b\d{2}xx xxxx xxxx (\d{4})\b/i);
    const period = find(lines, new RegExp(`(\\d{2}) ${MON} (\\d{4}) To (\\d{2}) ${MON} (\\d{4})`, 'i'));
    const due = find(lines, new RegExp(`^(\\d{2}) ${MON} (\\d{4}) ${AMT}$`, 'i'));
    const kind = find(lines, /^\s*(?:X+\s+)?(HSBC [A-Z ]+CARD|HSBC [A-Z]+)$/);
    const endYear = period ? Number(period[6]) : new Date().getFullYear();
    const endMonth = period ? monthNum(period[5]) : 12;
    const skip = /^(TOTAL|NET OUTSTANDING|OPENING BALANCE|PURCHASES|Interest Rate)/i;
    const tx = [];
    const re = new RegExp(`^(\\d{2})${MON}\\s+(.+?)\\s+${AMT}(\\s*CR)?$`, 'i');
    for (const l of lines) {
      const m = l.match(re);
      if (!m || skip.test(m[3])) continue;
      const month = monthNum(m[2]);
      // A December line on a January statement belongs to the previous year.
      const year = month > endMonth ? endYear - 1 : endYear;
      const foreign = m[3].match(/\s([A-Z]{3}) ([\d,]+\.\d{2})$/);
      tx.push({
        date: ymd(year, month, m[1]),
        payee: /^TO \d{4}/.test(m[3])
          ? 'Card payment'
          : tidyPayee(m[3].replace(/\s[A-Z]{3} [\d,]+\.\d{2}$/, '')),
        amount: (m[5] ? 1 : -1) * toPaise(m[4]),
        foreign: foreign
          ? { currency: foreign[1], amount: toPaise(foreign[2]) / 100 }
          : undefined,
      });
    }
    return {
      last4: card?.[1],
      cardName: kind?.[1],
      statementDate: period && ymd(period[6], period[5], period[4]),
      dueDate: due && ymd(due[3], due[2], due[1]),
      totalDue: due && toPaise(due[4]),
      transactions: tx,
      emiPlans: hsbcEmiPlans(lines),
    };
  },
};

// "Merchant 26 MAR 2026 101,205.16 4,473.56 17,613.12 6/6"
function hsbcEmiPlans(lines) {
  const i = lines.findIndex(l => /^Loan Summary Table/i.test(l));
  if (i < 0) return [];
  const re = new RegExp(`^(.+?) (\\d{2}) ${MON} (\\d{4}) ${AMT} ${AMT} ${AMT} (\\d+)\\/(\\d+)$`, 'i');
  const plans = [];
  for (const l of lines.slice(i + 1, i + 20)) {
    const m = l.match(re);
    if (m) {
      plans.push({
        lender: m[1],
        startDate: ymd(m[4], m[3], m[2]),
        principal: toPaise(m[5]),
        interest: toPaise(m[6]),
        emi: toPaise(m[7]),
        paidInstallments: Number(m[8]),
        tenureMonths: Number(m[9]),
      });
    }
  }
  return plans;
}

// Any other bank: a date at the start of the line and an amount at the end.
const GENERIC = {
  issuer: 'OTHER',
  detect: () => true,
  parse(lines) {
    const card = find(lines, /(?:X|x|\*){4,}\s*(\d{4})\b/);
    const tx = [];
    const dateRe = new RegExp(
      `^(?:(\\d{2})[\\/-](\\d{2})[\\/-](\\d{2,4})|(\\d{1,2})[ -]${MON}[ ,-]*(\\d{2,4}))\\s+(.+?)\\s+(?:Rs\\.?|INR|₹|C|\`)?\\s*${AMT}\\s*(Cr|CR|\\+)?$`,
      'i',
    );
    for (const l of lines) {
      const m = l.match(dateRe);
      if (!m) continue;
      const date = m[1] ? ymd(m[3], m[2], m[1]) : ymd(m[6], m[5], m[4]);
      if (!date) continue;
      tx.push({
        date,
        payee: tidyPayee(m[7]),
        amount: (m[9] ? 1 : -1) * toPaise(m[8]),
      });
    }
    return { last4: card?.[1], transactions: tx };
  },
};

const BANKS = [HDFC, ICICI, HSBC, GENERIC];

export function parseStatement(lines) {
  const text = lines.join('\n');
  const bank = BANKS.find(b => b.detect(text));
  const result = bank.parse(lines);
  return { issuer: bank.issuer, ...result };
}

/** Gmail searches that find statement emails with PDF attachments. */
export const STATEMENT_QUERIES = [
  '{from:Emailstatements.cards@hdfcbank.bank.in from:Emailstatements.cards@hdfcbank.net from:instaemailstatements.cards@hdfcbank.bank.in from:InstaEmailstatements.cards@hdfcbank.net} has:attachment',
  '{from:credit_cards@icici.bank.in from:credit_cards@icicibank.com} "Credit Card Statement" has:attachment',
  'from:creditcardstatement has:attachment',
];
