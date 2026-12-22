// Regression tests for input handling: passwords, dates, CSV output, lenders
// and the login-token cache.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  isCalendarDate,
  neutralizeCsvCell,
  normalizeDate,
  toCsv,
} from '../src/bankStatement.js';
import { createTokenCache, decodePasswordHeader } from '../src/http.js';
import { escapeRegExp, parseLoanStatement } from '../src/loans.js';

test('a malformed PDF password header is a 400, not a crash', () => {
  assert.throws(
    () => decodePasswordHeader('abc%E0%A4%A'),
    err => err.status === 400 && /password/i.test(err.message),
  );
  assert.throws(
    () => decodePasswordHeader('100%'),
    err => err.status === 400,
  );
  assert.equal(decodePasswordHeader('p%40ss%20word'), 'p@ss word');
  assert.equal(decodePasswordHeader(''), null);
  assert.equal(decodePasswordHeader(undefined), null);
});

test('dates that do not exist are rejected', () => {
  assert.equal(normalizeDate('31/04/2024'), null);
  assert.equal(normalizeDate('29/02/2025'), null);
  assert.equal(normalizeDate('30 Feb 2024'), null);
  assert.equal(normalizeDate('2024-02-30'), null);
  assert.equal(normalizeDate('2024-13-01'), null);
  assert.equal(normalizeDate('00/01/2024'), null);
});

test('real dates still read, including leap days', () => {
  assert.equal(normalizeDate('29/02/2024'), '2024-02-29');
  assert.equal(normalizeDate('31-Dec-23'), '2023-12-31');
  assert.equal(normalizeDate('2024-04-30'), '2024-04-30');
  assert.equal(isCalendarDate(2000, 2, 29), true);
  assert.equal(isCalendarDate(1900, 2, 29), false);
});

test('CSV cells that look like formulas are neutralized', () => {
  assert.equal(
    neutralizeCsvCell('=HYPERLINK("http://x")'),
    `'=HYPERLINK("http://x")`,
  );
  assert.equal(neutralizeCsvCell('+cmd'), `'+cmd`);
  assert.equal(neutralizeCsvCell('-2+3'), `'-2+3`);
  assert.equal(neutralizeCsvCell('@SUM(A1)'), `'@SUM(A1)`);
  assert.equal(neutralizeCsvCell('\tdata'), `'\tdata`);
  assert.equal(neutralizeCsvCell('\rdata'), `'\rdata`);
  // Amounts and ordinary text are untouched.
  assert.equal(neutralizeCsvCell('-1234.50'), '-1234.50');
  assert.equal(neutralizeCsvCell('+20'), '+20');
  assert.equal(neutralizeCsvCell('-1,234.50'), '-1,234.50');
  assert.equal(neutralizeCsvCell('Coffee shop'), 'Coffee shop');
  assert.equal(neutralizeCsvCell(null), '');

  assert.equal(
    toCsv([
      ['Date', 'Description', 'Amount'],
      ['2024-01-02', '=1+1', '-12.00'],
    ]),
    `"Date","Description","Amount"\n"2024-01-02","'=1+1","-12.00"`,
  );
});

test('lender names are matched literally', () => {
  assert.equal(escapeRegExp('L&T (Finance).*'), 'L&T \\(Finance\\)\\.\\*');
  const loan = parseLoanStatement([
    'Loan account statement',
    'L&T Finance Limited',
    'Loan amount: 5,00,000',
  ]);
  assert.equal(loan.lender, 'L&T Finance');
  // "Navi" must not match inside another word.
  assert.equal(
    parseLoanStatement(['Navigation fees', 'Loan amount 100']).lender,
    null,
  );
});

test('the token cache forgets expired tokens and stays bounded', () => {
  let time = 0;
  const cache = createTokenCache({ max: 3, ttlMs: 100, now: () => time });
  cache.add('a');
  assert.equal(cache.has('a'), true);
  time = 150;
  assert.equal(cache.has('a'), false);

  for (const key of ['b', 'c', 'd', 'e', 'f']) cache.add(key);
  assert.ok(cache.size <= 3);
  assert.equal(cache.has('f'), true);
  assert.equal(cache.has('b'), false);
});
