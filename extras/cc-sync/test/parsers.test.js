// All sample text below is made up; it only mirrors each bank's layout.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseAlert } from '../src/alerts.js';
import { parseLoanStatement } from '../src/loans.js';
import { parseStatement } from '../src/statements.js';
import { addAlert, addStatement, emptyState, readyTransactions } from '../src/store.js';

test('HDFC RuPay UPI alert', () => {
  const t = parseAlert(`Rs.701.00 has been debited from your RuPay Credit Card (ending 1111)
Paid to ****shop@hdfcbank
Date: 12-12-26
UPI Transaction Reference Number: 123456789012`);
  assert.deepEqual(
    { ...t },
    { issuer: 'HDFC', last4: '1111', amount: -70100, date: '2026-12-12', payee: 'shop@hdfcbank', ref: '123456789012' },
  );
});

test('HDFC card alert', () => {
  const t = parseAlert(
    'we would like to inform you that Rs. 4195.39 has been debited from your HDFC Bank Credit Card ending 2222 towards SOME STORE on 01 Dec, 2026 at 18:05:01 .',
  );
  assert.equal(t.amount, -419539);
  assert.equal(t.date, '2026-12-01');
  assert.equal(t.payee, 'SOME STORE');
});

test('ICICI purchase and payment alerts', () => {
  const buy = parseAlert(
    'Your ICICI Bank Credit Card XX3333 has been used for a transaction of INR 1,378.00 on Dec 09, 2026 at 03:24:00. Info: SOME MERCHANT. The Available',
  );
  assert.deepEqual([buy.last4, buy.amount, buy.date, buy.payee], ['3333', -137800, '2026-12-09', 'SOME MERCHANT']);
  const pay = parseAlert(
    'We have received payment of INR 8,756.85 on your ICICI Bank Credit Card account 4000 XXXX XXXX 3333 on 14-Nov-2026.',
  );
  assert.deepEqual([pay.amount, pay.date], [875685, '2026-11-14']);
});

test('HSBC foreign currency alert has no rupee amount yet', () => {
  const t = parseAlert(
    'your HSBC Credit Card xx4444 was used for a\ntransaction of USD 59.00 at SOME ORG on 30/11/26.',
  );
  assert.equal(t.amount, null);
  assert.deepEqual(t.foreign, { currency: 'USD', amount: 59 });
});

test('unrelated email is ignored', () => {
  assert.equal(parseAlert('Your account statement is ready'), null);
});

test('HDFC statement', () => {
  const s = parseStatement([
    'Example HDFC Bank Credit Card Statement',
    'Some Name Credit Card No. 600000XXXXXX2222',
    'Statement Date 01 Dec, 2026',
    'C 1,000.00 C 500.00 + C 2,000.00 + C 0.00 = C 2,500.00',
    'C 125.00 21 Dec, 2026',
    '02/11/2026| 16:33 UPI-Tea Shop C 225.00 l',
    '03/11/2026| 14:33 BPPY PYMT ABC (Ref# 1) + C 1,000.00 l',
    '17/11/2026| 11:08 EMI SOME COLLEGE + 236 C 1,750.00 l',
    'BPPY CC PAYMENT XYZ (Ref#',
    '20/11/2026| 00:15 + C 50.00 l',
  ]);
  assert.equal(s.issuer, 'HDFC');
  assert.equal(s.last4, '2222');
  assert.deepEqual([s.statementDate, s.dueDate, s.minDue, s.totalDue], ['2026-12-01', '2026-12-21', 12500, 250000]);
  assert.deepEqual(
    s.transactions.map(t => [t.payee, t.amount]),
    [['Tea Shop', -22500], ['BPPY PYMT ABC', 100000], ['SOME COLLEGE', -175000], ['BPPY CC PAYMENT XYZ', 5000]],
  );
});

test('ICICI statement', () => {
  const s = parseStatement([
    'CREDIT CARD STATEMENT',
    'STATEMENT DATE STATEMENT DATE',
    'December 12, 2026 l To update',
    'PAYMENT DUE DATE PAYMENT DUE DATE',
    'December 30, 2026 Scan to Pay',
    'Total Amount due Previous Balance',
    '= + + -',
    '` 9,320.00',
    'Minimum Amount due CREDIT SUMMARY',
    '` 470.00',
    'Example ICICI Bank Credit Card',
    '4000XXXXXXXX3333',
    '14/11/2026 14563599372 BBPS Payment received 0 8,756.85 CR',
    '100% 09/12/2026 14742769752 SOME SHOP BANGALORE IN 27 1,378.00',
  ]);
  assert.deepEqual([s.issuer, s.last4, s.statementDate, s.dueDate, s.totalDue, s.minDue], ['ICICI', '3333', '2026-12-12', '2026-12-30', 932000, 47000]);
  assert.deepEqual(s.transactions.map(t => [t.date, t.payee, t.amount]), [
    ['2026-11-14', 'BBPS Payment received', 875685],
    ['2026-12-09', 'SOME SHOP', -137800],
  ]);
});

test('HSBC statement with a December line on a January statement', () => {
  const s = parseStatement([
    '26 JAN 2027 1,000.00',
    'XXXXXXXXXXX 09 DEC 2026 To 08 JAN 2027 0.00',
    'XXXXXXXXXXX HSBC PLATINUM',
    'State: 29 40xx xxxx xxxx 4444 40xx xxxx xxxx 4444',
    'PURCHASES & INSTALLMENTS',
    '03JAN TO 4000 0000 0000 4444 5,714.66 CR',
    '30DEC SOME ORG WWW.SOME.ORG VA USD 59.00 5,488.01',
    '08JAN NET OUTSTANDING BALANCE 0.00',
    'Loan Summary Table',
    'Merchant Name Loan Booking Date Principal Interest Installment amount Tenure',
    'Some Academy 26 MAR 2026 101,205.16 4,473.56 17,613.12 6/6',
  ]);
  assert.deepEqual([s.issuer, s.last4, s.cardName, s.dueDate, s.totalDue], ['HSBC', '4444', 'HSBC PLATINUM', '2027-01-26', 100000]);
  assert.deepEqual(s.transactions.map(t => [t.date, t.payee, t.amount]), [
    ['2027-01-03', 'Card payment', 571466],
    ['2026-12-30', 'SOME ORG WWW.SOME.ORG VA', -548801],
  ]);
  assert.equal(s.emiPlans[0].tenureMonths, 6);
});

test('alert and statement copies of one purchase merge, keeping the alert id', () => {
  const state = emptyState();
  addAlert(state, { issuer: 'HSBC', last4: '4444', date: '2026-12-30', amount: null, foreign: { currency: 'USD', amount: 59 }, payee: 'SOME ORG' }, 'msg-1');
  addAlert(state, { issuer: 'HSBC', last4: '4444', date: '2026-12-30', amount: null, foreign: { currency: 'USD', amount: 59 }, payee: 'SOME ORG' }, 'msg-1');
  assert.equal(readyTransactions(state, 'HSBC-4444').length, 0, 'foreign alert waits for statement');
  const alertId = state.transactions['HSBC-4444'][0].id;
  const stmt = {
    issuer: 'HSBC', last4: '4444', statementDate: '2027-01-08',
    transactions: [
      { date: '2026-12-31', payee: 'SOME ORG', amount: -548801, foreign: { currency: 'USD', amount: 59 } },
      { date: '2027-01-03', payee: 'Card payment', amount: 571466 },
    ],
  };
  assert.equal(addStatement(state, stmt).added, 1);
  assert.equal(addStatement(state, stmt).added, 0, 'same statement twice adds nothing');
  const ready = readyTransactions(state, 'HSBC-4444');
  assert.deepEqual(ready.map(t => [t.id === alertId, t.amount]), [[true, -548801], [false, 571466]]);
});

test('loan statement fields', () => {
  const loan = parseLoanStatement([
    'Example Bajaj Finance Loan Statement',
    'Loan Account No: ABC00001234',
    'Loan Amount: Rs. 5,00,000.00',
    'Rate of Interest: 11.5% p.a.',
    'Tenure: 36 Months',
    'EMI Amount: Rs. 16,489.00',
    'Principal Outstanding: 3,20,145.50',
    'First EMI Date: 05/02/2026',
  ]);
  assert.deepEqual(loan, {
    lender: 'Bajaj', accountLast4: '1234', principal: 50000000, outstanding: 32014550,
    emi: 1648900, ratePercent: 11.5, tenureMonths: 36, startDate: '2026-02-05', nextDueDate: null,
  });
});

test('foreign alert missing from a later statement is marked not posted', () => {
  const state = emptyState();
  addAlert(state, { issuer: 'HSBC', last4: '4444', date: '2026-11-03', amount: null, foreign: { currency: 'SGD', amount: 1.38 }, payee: 'CARD CHECK' }, 'msg-9');
  addStatement(state, { issuer: 'HSBC', last4: '4444', statementDate: '2026-12-08', transactions: [] });
  assert.equal(state.transactions['HSBC-4444'][0].notPosted, true);
});
