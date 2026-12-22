// Parses per-purchase alert emails. Each parser gets the plain-text body and
// returns a transaction, or null if the email is not one it understands.
// Amounts are in paise: negative = spend, positive = payment/refund.
import { tidyPayee, toPaise, ymd } from './util.js';

const AMT = '([\\d,]+(?:\\.\\d{1,2})?)';

const PARSERS = [
  {
    issuer: 'HDFC',
    // RuPay credit card used over UPI
    re: new RegExp(
      `Rs\\.?\\s*${AMT} has been debited from your RuPay Credit Card \\(ending (\\d{4})\\)\\s*Paid to (.+?)\\s*Date:\\s*(\\d{2})-(\\d{2})-(\\d{2,4})(?:[\\s\\S]*?Reference Number:\\s*(\\d+))?`,
      'i',
    ),
    map: m => ({
      last4: m[2],
      amount: -toPaise(m[1]),
      date: ymd(m[6], m[5], m[4]),
      payee: tidyPayee(m[3].replace(/^\*+/, '')),
      ref: m[7],
    }),
  },
  {
    issuer: 'HDFC',
    re: new RegExp(
      `Rs\\.?\\s*${AMT} has been debited from your HDFC Bank Credit Card ending (\\d{4}) towards (.+?) on (\\d{1,2}) (\\w{3}),? (\\d{4})`,
      'i',
    ),
    map: m => ({
      last4: m[2],
      amount: -toPaise(m[1]),
      date: ymd(m[6], m[5], m[4]),
      payee: tidyPayee(m[3]),
    }),
  },
  {
    issuer: 'ICICI',
    re: new RegExp(
      `ICICI Bank Credit Card XX(\\d{4}) has been used for a transaction of ([A-Z]{3}) ${AMT} on (\\w{3}) (\\d{1,2}), (\\d{4})[\\s\\S]*?Info:\\s*(.+?)\\.\\s`,
      'i',
    ),
    map: m => ({
      last4: m[1],
      ...money(m[2], m[3], -1),
      date: ymd(m[6], m[4], m[5]),
      payee: tidyPayee(m[7]),
    }),
  },
  {
    issuer: 'ICICI',
    re: new RegExp(
      `received payment of INR ${AMT} on your ICICI Bank Credit Card account [\\dX ]*?(\\d{4}) on (\\d{1,2})-(\\w{3})-(\\d{4})`,
      'i',
    ),
    map: m => ({
      last4: m[2],
      amount: toPaise(m[1]),
      date: ymd(m[5], m[4], m[3]),
      payee: 'Card payment',
      isPayment: true,
    }),
  },
  {
    issuer: 'HSBC',
    re: new RegExp(
      `HSBC Credit Card xx(\\d{4}) was used for a transaction of ([A-Z]{3}) ${AMT} at (.+?) on (\\d{2})\\/(\\d{2})\\/(\\d{2,4})`,
      'i',
    ),
    map: m => ({
      last4: m[1],
      ...money(m[2], m[3], -1),
      date: ymd(m[7], m[6], m[5]),
      payee: tidyPayee(m[4]),
    }),
  },
];

// Foreign-currency alerts carry no rupee amount: the statement supplies it.
function money(currency, amount, sign) {
  const value = toPaise(amount);
  return currency.toUpperCase() === 'INR'
    ? { amount: sign * value }
    : { amount: null, foreign: { currency: currency.toUpperCase(), amount: value / 100 } };
}

export function parseAlert(text) {
  const body = String(text).replace(/\s+/g, ' ');
  for (const p of PARSERS) {
    const m = body.match(p.re);
    if (!m) continue;
    const tx = { issuer: p.issuer, ...p.map(m) };
    if (tx.date && (tx.amount != null || tx.foreign)) return tx;
  }
  return null;
}

/** Gmail searches that find alert emails. */
export const ALERT_QUERIES = [
  '{from:alerts@hdfcbank.bank.in from:alerts@hdfcbank.net} "Credit Card"',
  '{from:credit_cards@icici.bank.in from:credit_cards@icicibank.com} {"Transaction alert" "Payment received"}',
  '{from:hsbc.bank.in from:hsbc.co.in} "Credit Card Transaction Alert"',
];
