import type { TransactionEntity } from '@actual-app/core/types/models';

import { isStill } from './motion';

const FRESH_MS = 5000;
type Slide = 'forward' | 'back';

let added = { id: '', at: 0 };
let deleted: { transaction: TransactionEntity; at: number } | null = null;
let slide: { direction: Slide; at: number } | null = null;

const isFresh = (at: number, ms = FRESH_MS) => Date.now() - at < ms;

/** Remembers a new row, so the list it lands in can flash it. */
export function markAdded(id: string) {
  added = { id, at: Date.now() };
}

/** Remembers a deleted transaction, so the list can fold its row away. */
export function markDeleted(transaction: TransactionEntity) {
  deleted = { transaction, at: Date.now() };
}

/** The transaction deleted a moment ago, if it should fold away now. */
export function justDeleted() {
  return deleted && isFresh(deleted.at, 1500) && !isStill()
    ? deleted.transaction
    : null;
}

/** The class for a row that was just added, or brought back with Undo. */
export function rowEntryClass(id: string) {
  if (added.id === id && isFresh(added.at)) return 'fx-flash';
  if (deleted?.transaction.id === id && isFresh(deleted.at, 15000)) {
    return 'fx-unfold fx-flash';
  }
  return '';
}

/** Which way the next page should slide in, set by the tab being tapped. */
export function markSlide(direction: Slide) {
  slide = { direction, at: Date.now() };
}

export function pageEntryClass() {
  return slide && isFresh(slide.at, 1000)
    ? `fx-page-${slide.direction}`
    : 'fx-page-in';
}
