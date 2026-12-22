import type { LoanMeta } from './index';

export type LoanProgress = {
  paid: number;
  left: number;
  fractionPaid: number;
  nextDue: string | null;
  endDate: string | null;
  /** Principal left by the standard monthly payment schedule, in cents. */
  expectedOutstanding: number | null;
};

function addMonths(date: string, months: number) {
  const [y, m, d] = date.split('-').map(Number);
  const total = m - 1 + months;
  const year = y + Math.floor(total / 12);
  const month = (total % 12) + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(Math.min(d, lastDay)).padStart(2, '0')}`;
}

/** Payments made so far, assuming one payment a month from the first payment date. */
export function loanProgress(
  meta: LoanMeta,
  today: string,
): LoanProgress | null {
  if (!meta.startDate || !meta.tenureMonths) return null;
  const tenure = meta.tenureMonths;
  let paid = 0;
  while (paid < tenure && addMonths(meta.startDate, paid) <= today) paid++;
  const left = tenure - paid;

  let expectedOutstanding: number | null = null;
  if (meta.principal && meta.ratePercent != null) {
    const r = meta.ratePercent / 1200;
    const p = meta.principal;
    const emi =
      meta.emi ||
      (r === 0
        ? p / tenure
        : (p * r * (1 + r) ** tenure) / ((1 + r) ** tenure - 1));
    expectedOutstanding =
      r === 0
        ? Math.max(0, p - emi * paid)
        : Math.max(0, p * (1 + r) ** paid - (emi * ((1 + r) ** paid - 1)) / r);
    expectedOutstanding = Math.round(expectedOutstanding);
  }

  return {
    paid,
    left,
    fractionPaid: paid / tenure,
    nextDue: left > 0 ? addMonths(meta.startDate, paid) : null,
    endDate: addMonths(meta.startDate, tenure - 1),
    expectedOutstanding,
  };
}
