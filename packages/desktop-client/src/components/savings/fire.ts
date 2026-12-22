// FIRE (Financial Independence, Retire Early) maths. Amounts are integer
// cents; rates are percentages per year.

export type FireInputs = {
  monthlyExpenses: number;
  currentAge: number;
  targetAge: number;
  withdrawalRate: number; // e.g. 3.5
  inflation: number; // e.g. 6
  expectedReturn: number; // e.g. 10
  currentSavings: number;
  monthlyInvestment: number;
  yearlyStepUp: number; // % rise in the monthly investment each year
};

export type FireResult = {
  fireNumber: number; // in today's money
  leanFireNumber: number;
  fatFireNumber: number;
  fireNumberAtTarget: number; // in money of the target year
  progress: number; // 0..1, current savings / FIRE number today
  yearsToFire: number | null; // null if not reached within 60 years
  fireAge: number | null;
  coastFireNumber: number; // needed today to reach the target with no more investing
  hasCoastFire: boolean;
  monthlyNeededForTarget: number | null; // investment needed to retire at targetAge
  projection: Array<{ age: number; savings: number; needed: number }>;
  /** Same as projection, one point per year, for charts. */
  yearly: Array<{ age: number; savings: number; needed: number }>;
};

const MAX_YEARS = 60;

function monthlyRate(yearlyPercent: number) {
  return (1 + yearlyPercent / 100) ** (1 / 12) - 1;
}

/** Savings and target, month by month. Stops at `months` or at FIRE. */
function simulate(
  input: FireInputs,
  monthlyInvestment: number,
  months: number,
  onYear?: (year: number, savings: number, needed: number) => void,
) {
  const r = monthlyRate(input.expectedReturn);
  const inf = monthlyRate(input.inflation);
  const fire = fireNumberToday(input);
  let savings = input.currentSavings;
  let needed = fire;
  let invest = monthlyInvestment;
  onYear?.(0, savings, needed);
  for (let m = 1; m <= months; m++) {
    savings = savings * (1 + r) + invest;
    needed *= 1 + inf;
    if (m % 12 === 0) {
      invest *= 1 + input.yearlyStepUp / 100;
      onYear?.(m / 12, savings, needed);
    }
    if (savings >= needed && !onYear) return { month: m, savings, needed };
  }
  return { month: null, savings, needed };
}

function fireNumberToday(input: FireInputs) {
  if (input.withdrawalRate <= 0) return Infinity;
  return (input.monthlyExpenses * 12 * 100) / input.withdrawalRate;
}

export function calculateFire(input: FireInputs): FireResult {
  const fireNumber = fireNumberToday(input);
  const yearsLeft = Math.max(0, input.targetAge - input.currentAge);
  const fireNumberAtTarget =
    fireNumber * (1 + input.inflation / 100) ** yearsLeft;

  const reached =
    input.currentSavings >= fireNumber
      ? { month: 0 }
      : simulate(input, input.monthlyInvestment, MAX_YEARS * 12);
  const yearsToFire = reached.month == null ? null : reached.month / 12;

  const coastFireNumber =
    fireNumberAtTarget / (1 + input.expectedReturn / 100) ** yearsLeft;

  // Smallest monthly investment that reaches FIRE by the target age.
  let monthlyNeededForTarget: number | null = null;
  if (yearsLeft > 0) {
    const months = yearsLeft * 12;
    const reaches = (x: number) => simulate(input, x, months).month != null;
    if (reaches(0)) {
      monthlyNeededForTarget = 0;
    } else {
      let lo = 0;
      let hi = Math.max(fireNumberAtTarget, 1);
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        if (reaches(mid)) hi = mid;
        else lo = mid;
      }
      monthlyNeededForTarget = Math.ceil(hi);
    }
  } else if (input.currentSavings >= fireNumber) {
    monthlyNeededForTarget = 0;
  }

  const projection: FireResult['projection'] = [];
  const yearly: FireResult['yearly'] = [];
  const horizon = Math.min(
    MAX_YEARS,
    Math.max(yearsLeft, yearsToFire != null ? Math.ceil(yearsToFire) : 0, 5) +
      5,
  );
  const step = horizon > 30 ? 10 : 5;
  simulate(
    input,
    input.monthlyInvestment,
    horizon * 12,
    (year, savings, needed) => {
      const point = {
        age: input.currentAge + year,
        savings: Math.round(savings),
        needed: Math.round(needed),
      };
      yearly.push(point);
      if (year % step === 0) {
        projection.push(point);
      }
    },
  );

  return {
    fireNumber: Math.round(fireNumber),
    leanFireNumber: Math.round(fireNumber * 0.7),
    fatFireNumber: Math.round(fireNumber * 1.5),
    fireNumberAtTarget: Math.round(fireNumberAtTarget),
    progress:
      fireNumber > 0 ? Math.min(1, input.currentSavings / fireNumber) : 0,
    yearsToFire,
    fireAge: yearsToFire == null ? null : input.currentAge + yearsToFire,
    coastFireNumber: Math.round(coastFireNumber),
    hasCoastFire: input.currentSavings >= coastFireNumber,
    monthlyNeededForTarget,
    projection,
    yearly,
  };
}

/** Value after `years`, growing yearly at `ratePercent`, adding `monthly`. */
export function futureValue(
  present: number,
  monthly: number,
  ratePercent: number,
  years: number,
) {
  const r = monthlyRate(ratePercent);
  let value = present;
  for (let m = 0; m < Math.round(years * 12); m++) {
    value = value * (1 + r) + monthly;
  }
  return Math.round(value);
}
