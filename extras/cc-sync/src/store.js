// Keeps what was read from Gmail, so each email is processed once and alert
// and statement copies of the same purchase are merged. Stored with mode 600.
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { daysBetween, hashId } from './util.js';

export const cardKey = (issuer, last4) => `${issuer}-${last4}`;

export function emptyState() {
  return { version: 1, uidValidity: null, processed: {}, cards: {}, transactions: {}, lastSync: null, lastError: null };
}

export function loadState(dir) {
  const file = join(dir, 'state.json');
  if (!existsSync(file)) return emptyState();
  return { ...emptyState(), ...JSON.parse(readFileSync(file, 'utf8')) };
}

export function saveState(dir, state) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = join(dir, 'state.json');
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(state), { mode: 0o600 });
  renameSync(tmp, file);
  chmodSync(file, 0o600);
}

function cardOf(state, issuer, last4) {
  const key = cardKey(issuer, last4);
  state.cards[key] ??= { issuer, last4, statements: [], emiPlans: [] };
  state.transactions[key] ??= [];
  return key;
}

function sameForeign(a, b) {
  return a && b && a.currency === b.currency && Math.abs(a.amount - b.amount) < 0.01;
}

/** Adds one parsed alert. `source` identifies the email so it is added once. */
export function addAlert(state, alert, source) {
  if (!alert.last4) return false;
  const key = cardOf(state, alert.issuer, alert.last4);
  const list = state.transactions[key];
  const id = hashId('alert', source);
  if (list.some(t => t.id === id)) return false;
  // The statement may already have this purchase.
  const twin = list.find(
    t =>
      t.source === 'statement' &&
      !t.alertId &&
      daysBetween(t.date, alert.date) <= 3 &&
      (alert.amount != null ? t.amount === alert.amount : sameForeign(t.foreign, alert.foreign)),
  );
  if (twin) {
    twin.alertId = id;
    return false;
  }
  list.push({
    id,
    date: alert.date,
    amount: alert.amount,
    payee: alert.payee,
    foreign: alert.foreign,
    source: 'alert',
  });
  return true;
}

/** Adds a parsed statement: its summary, and transactions not seen yet. */
export function addStatement(state, stmt, sourceLabel) {
  if (!stmt.last4) return { added: 0 };
  const key = cardOf(state, stmt.issuer, stmt.last4);
  const card = state.cards[key];
  if (stmt.cardName) card.cardName = stmt.cardName;
  if (stmt.emiPlans?.length) card.emiPlans = stmt.emiPlans;
  const summary = {
    statementDate: stmt.statementDate,
    dueDate: stmt.dueDate,
    totalDue: stmt.totalDue,
    minDue: stmt.minDue,
    source: sourceLabel,
  };
  card.statements = [
    summary,
    ...card.statements.filter(s => s.statementDate !== summary.statementDate),
  ]
    .sort((a, b) => String(b.statementDate).localeCompare(String(a.statementDate)))
    .slice(0, 24);

  const list = state.transactions[key];
  const seen = new Map();
  let added = 0;
  for (const t of stmt.transactions) {
    // Two identical lines on one statement are two purchases.
    const base = `${t.date}|${t.amount}|${t.payee}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    const id = hashId('stmt', key, base, n);
    if (list.some(x => x.id === id || x.statementId === id)) continue;
    const twin = list.find(
      x =>
        x.source === 'alert' &&
        !x.statementId &&
        daysBetween(x.date, t.date) <= 3 &&
        (x.amount != null ? x.amount === t.amount : sameForeign(x.foreign, t.foreign)),
    );
    if (twin) {
      // Same purchase: keep the alert's id (it may already be imported), but
      // take the statement's rupee amount.
      twin.statementId = id;
      twin.amount = t.amount;
      twin.payee = t.payee || twin.payee; // statements name the merchant
      twin.notes = t.notes ?? twin.notes;
      continue;
    }
    list.push({ id, ...t, source: 'statement' });
    added++;
  }
  // A foreign-currency alert that a later statement does not show was only a
  // card check or a hold that never posted.
  if (stmt.statementDate) {
    for (const x of list) {
      if (x.amount == null && daysBetween(x.date, stmt.statementDate) > 10 && x.date < stmt.statementDate) {
        x.notPosted = true;
      }
    }
  }
  return { added, key };
}

/** Transactions ready to import (rupee amount known), oldest first. */
export function readyTransactions(state, key, since) {
  return (state.transactions[key] ?? [])
    .filter(t => t.amount != null && (!since || t.date >= since))
    .sort((a, b) => a.date.localeCompare(b.date));
}
