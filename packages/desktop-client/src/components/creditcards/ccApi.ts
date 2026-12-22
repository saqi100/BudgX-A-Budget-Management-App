// Talks to the optional cc-sync service (served under /cc-api on the same
// server as Actual). It reads card alerts and statements from Gmail and turns
// PDF and Excel statements into CSV; it needs the user to be logged in to the
// Actual server. Everything else in Actual works without it.
import { send } from '@actual-app/core/platform/client/connection';
import * as asyncStorage from '@actual-app/core/platform/server/asyncStorage';

import { apiBase } from './apiBase';

export type CcTransaction = {
  id: string;
  date: string;
  amount: number; // cents: negative = spend
  payee: string;
  notes?: string;
  foreign?: { currency: string; amount: number };
  source: 'alert' | 'statement';
};

export type CcStatementSummary = {
  statementDate: string | null;
  dueDate: string | null;
  totalDue: number | null;
  minDue: number | null;
};

export type CcEmiPlan = {
  lender: string;
  startDate: string | null;
  principal: number;
  interest: number;
  emi: number;
  paidInstallments: number;
  tenureMonths: number;
};

export type CcFoundCard = {
  key: string;
  issuer: string;
  last4: string;
  cardName: string | null;
  latestStatement: CcStatementSummary | null;
  emiPlans: CcEmiPlan[];
  pendingForeign: number;
};

export type CcStatus = {
  configured: boolean;
  syncing: boolean;
  lastSync: string | null;
  lastError: string | null;
  autoSyncMinutes: number;
};

export type ParsedLoan = {
  lender: string | null;
  accountLast4: string | null;
  principal: number | null;
  outstanding: number | null;
  emi: number | null;
  ratePercent: number | null;
  tenureMonths: number | null;
  startDate: string | null;
  nextDueDate: string | null;
};

export class CcApiError extends Error {
  /** True when no cc-sync service answered (not running or not set up). */
  get unreachable() {
    return this.status === 0 || [404, 502, 503, 504].includes(this.status);
  }

  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = (await asyncStorage.getItem('user-token')) ?? '';
  const serverUrl = await send('get-server-url');
  if (!serverUrl) {
    // Local-only budget: there is no server for cc-sync to run beside.
    throw new CcApiError('The card sync service is not reachable.', 0);
  }
  let res: Response;
  try {
    res = await fetch(`${apiBase(serverUrl)}${path}`, {
      ...init,
      headers: { ...init.headers, 'x-actual-token': token },
    });
  } catch {
    throw new CcApiError('The card sync service is not reachable.', 0);
  }
  const body = await res.json().catch(() => null);
  if (res.ok && body == null) {
    // Something else answered (such as the app's own index page).
    throw new CcApiError('The card sync service is not reachable.', 0);
  }
  if (!res.ok) {
    throw new CcApiError(
      body?.error ?? 'The card sync service is not available.',
      res.status,
      body?.code,
    );
  }
  return body as T;
}

function uploadPdf<T>(path: string, file: File, password?: string) {
  return request<T>(path, {
    method: 'POST',
    body: file,
    headers: {
      'content-type': 'application/pdf',
      ...(password ? { 'x-pdf-password': encodeURIComponent(password) } : {}),
    },
  });
}

export const ccApi = {
  convertStatement: (file: File, password?: string) =>
    request<{
      csv: string;
      balance: {
        closing: number;
        closingDate: string;
        openingDate: string;
      } | null;
    }>(`/bank-statement?${new URLSearchParams({ name: file.name })}`, {
      method: 'POST',
      body: file,
      headers: {
        'content-type': 'application/octet-stream',
        ...(password ? { 'x-pdf-password': encodeURIComponent(password) } : {}),
      },
    }),
  status: () => request<CcStatus>('/status'),
  sync: () => request<{ ok: true }>('/sync', { method: 'POST' }),
  cards: () => request<{ cards: CcFoundCard[] }>('/cards'),
  transactions: (issuer: string, last4: string, since?: string) =>
    request<{ transactions: CcTransaction[] }>(
      `/transactions?${new URLSearchParams({ issuer, last4, since: since ?? '' })}`,
    ),
  uploadStatement: (file: File, password?: string) =>
    uploadPdf<{
      issuer: string;
      last4: string;
      cardName: string | null;
      transactions: CcTransaction[];
    }>('/statement', file, password),
  uploadLoanStatement: (file: File, password?: string) =>
    uploadPdf<{ loan: ParsedLoan }>('/loan-statement', file, password),
};

let availability: Promise<boolean> | null = null;

/**
 * Whether the cc-sync service answers. Checked once per session; a failed
 * check is retried on the next call so starting the service later works.
 */
export function isCcSyncAvailable(): Promise<boolean> {
  availability ??= ccApi.status().then(
    () => true,
    () => {
      availability = null;
      return false;
    },
  );
  return availability;
}
