import { calculateFire, futureValue } from './fire';

const base = {
  monthlyExpenses: 5000000, // 50,000 a month
  currentAge: 30,
  targetAge: 45,
  withdrawalRate: 4,
  inflation: 6,
  expectedReturn: 10,
  currentSavings: 0,
  monthlyInvestment: 0,
  yearlyStepUp: 0,
};

describe('calculateFire', () => {
  it('uses yearly expenses divided by the withdrawal rate', () => {
    const r = calculateFire(base);
    // 6,00,000 a year / 4% = 1,50,00,000
    expect(r.fireNumber).toBe(1500000000);
    expect(r.leanFireNumber).toBe(1050000000);
    expect(r.fatFireNumber).toBe(2250000000);
  });

  it('grows the target with inflation to the target age', () => {
    const r = calculateFire(base);
    // 1.5 crore * 1.06^15 ≈ 3.59 crore
    expect(r.fireNumberAtTarget / 100).toBeCloseTo(35948369, -3);
  });

  it('is never reached with no savings and no investing', () => {
    const r = calculateFire(base);
    expect(r.yearsToFire).toBeNull();
    expect(r.fireAge).toBeNull();
    expect(r.hasCoastFire).toBe(false);
  });

  it('is reached already when savings cover the target', () => {
    const r = calculateFire({ ...base, currentSavings: 1600000000 });
    expect(r.yearsToFire).toBe(0);
    expect(r.progress).toBe(1);
    expect(r.hasCoastFire).toBe(true);
    expect(r.monthlyNeededForTarget).toBe(0);
  });

  it('finds the age and the monthly investment needed', () => {
    const r = calculateFire({
      ...base,
      currentSavings: 200000000,
      monthlyInvestment: 10000000,
    });
    expect(r.fireAge).not.toBeNull();
    expect(r.fireAge!).toBeGreaterThan(40);
    expect(r.fireAge!).toBeLessThan(50);
    // Investing exactly the suggested amount reaches FIRE by 45.
    const needed = r.monthlyNeededForTarget!;
    const check = calculateFire({
      ...base,
      currentSavings: 200000000,
      monthlyInvestment: needed,
    });
    expect(check.fireAge!).toBeLessThanOrEqual(45.01);
    const less = calculateFire({
      ...base,
      currentSavings: 200000000,
      monthlyInvestment: needed * 0.95,
    });
    expect(less.fireAge!).toBeGreaterThan(45);
  });

  it('a yearly step-up reaches FIRE sooner', () => {
    const flat = calculateFire({ ...base, monthlyInvestment: 5000000 });
    const stepUp = calculateFire({
      ...base,
      monthlyInvestment: 5000000,
      yearlyStepUp: 10,
    });
    expect(stepUp.fireAge!).toBeLessThan(flat.fireAge!);
  });

  it('starts the projection at the current age', () => {
    const r = calculateFire({
      ...base,
      currentSavings: 100000000,
      monthlyInvestment: 5000000,
    });
    expect(r.projection[0]).toEqual({
      age: 30,
      savings: 100000000,
      needed: 1500000000,
    });
    expect(r.projection.length).toBeGreaterThan(2);
  });
});

describe('futureValue', () => {
  it('compounds a lump sum', () => {
    expect(futureValue(10000000, 0, 10, 1)).toBeCloseTo(11000000, -2);
  });
  it('adds monthly contributions', () => {
    expect(futureValue(0, 100000, 0, 1)).toBe(1200000);
  });
});
