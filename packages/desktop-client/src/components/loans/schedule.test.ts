import { loanProgress } from './schedule';

describe('loanProgress', () => {
  const loan = {
    lender: 'Example Bank',
    principal: 50000000, // 5,00,000.00
    ratePercent: 12,
    tenureMonths: 12,
    emi: 4442439, // 44,424.39
    startDate: '2026-01-31',
  };

  it('counts EMIs due so far and the next date', () => {
    const p = loanProgress(loan, '2026-03-15');
    expect(p).toMatchObject({
      paid: 2,
      left: 10,
      nextDue: '2026-03-31',
      endDate: '2026-12-31',
    });
  });

  it('clamps EMI dates to short months', () => {
    expect(loanProgress(loan, '2026-02-28')?.paid).toBe(2);
  });

  it('follows the amortisation schedule', () => {
    // After 6 of 12 EMIs at 1% a month, about 2,57,467 is left.
    const left = loanProgress(loan, '2026-06-30')?.expectedOutstanding ?? 0;
    expect(Math.abs(left - 25746700)).toBeLessThan(2000);
  });

  it('is finished after the last EMI', () => {
    expect(loanProgress(loan, '2027-01-01')).toMatchObject({
      paid: 12,
      left: 0,
      nextDue: null,
    });
  });

  it('needs a start date and tenure', () => {
    expect(loanProgress({ lender: 'X' }, '2026-01-01')).toBeNull();
  });
});
