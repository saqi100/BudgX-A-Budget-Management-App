// Kinds of savings, with typical yearly returns used as starting values.
// Labels are translated where they are shown.
export type SavingType = {
  id: string;
  label: string;
  example: string;
  defaultReturn: number;
  hasMaturity: boolean;
  monthlyLabel: string;
  countForFire: boolean;
};

export const SAVING_TYPES: SavingType[] = [
  {
    id: 'savings-account',
    label: 'Savings account',
    example: 'e.g. Rainy day fund',
    defaultReturn: 2,
    hasMaturity: false,
    monthlyLabel: 'Added each month',
    countForFire: true,
  },
  {
    id: 'high-yield',
    label: 'High-yield savings',
    example: 'e.g. Emergency fund',
    defaultReturn: 4,
    hasMaturity: false,
    monthlyLabel: 'Added each month',
    countForFire: false,
  },
  {
    id: 'term-deposit',
    label: 'Term deposit / CD',
    example: 'e.g. 12-month deposit',
    defaultReturn: 5,
    hasMaturity: true,
    monthlyLabel: 'Added each month',
    countForFire: true,
  },
  {
    id: 'retirement',
    label: 'Retirement account',
    example: 'e.g. Workplace pension',
    defaultReturn: 7,
    hasMaturity: false,
    monthlyLabel: 'Monthly contribution (you + employer)',
    countForFire: true,
  },
  {
    id: 'funds',
    label: 'Index / Mutual funds',
    example: 'e.g. Global index fund',
    defaultReturn: 8,
    hasMaturity: false,
    monthlyLabel: 'Monthly investment',
    countForFire: true,
  },
  {
    id: 'stocks',
    label: 'Stocks / ETFs',
    example: 'e.g. Brokerage account',
    defaultReturn: 8,
    hasMaturity: false,
    monthlyLabel: 'Added each month',
    countForFire: true,
  },
  {
    id: 'real-estate',
    label: 'Real estate',
    example: 'e.g. Rental flat',
    defaultReturn: 5,
    hasMaturity: false,
    monthlyLabel: 'Added each month',
    countForFire: false,
  },
  {
    id: 'metals',
    label: 'Precious metals',
    example: 'e.g. Gold coins',
    defaultReturn: 5,
    hasMaturity: false,
    monthlyLabel: 'Added each month',
    countForFire: true,
  },
  {
    id: 'crypto',
    label: 'Crypto',
    example: 'e.g. Bitcoin wallet',
    defaultReturn: 0,
    hasMaturity: false,
    monthlyLabel: 'Added each month',
    countForFire: false,
  },
  {
    id: 'other',
    label: 'Other',
    example: 'e.g. Savings club',
    defaultReturn: 4,
    hasMaturity: true,
    monthlyLabel: 'Added each month',
    countForFire: true,
  },
];

// Type ids saved by earlier versions, mapped to the type that replaced them.
const RENAMED: Record<string, string> = {
  emergency: 'high-yield',
  fd: 'term-deposit',
  rd: 'term-deposit',
  ppf: 'retirement',
  epf: 'retirement',
  nps: 'retirement',
  'mf-equity': 'funds',
  'mf-debt': 'funds',
  gold: 'metals',
};

export function savingType(id: string): SavingType {
  const current = RENAMED[id] ?? id;
  return (
    SAVING_TYPES.find(t => t.id === current) ??
    SAVING_TYPES[SAVING_TYPES.length - 1]
  );
}
