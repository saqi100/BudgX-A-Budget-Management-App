/**
 * Where the device is, from its time zone first (the closest thing to a
 * location the browser gives without asking) and then its language. Returns
 * a two-letter region code such as 'IN', or null.
 */
export function detectRegion(): string | null {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (TIME_ZONE_REGIONS[zone]) {
      return TIME_ZONE_REGIONS[zone];
    }
  } catch {
    // Older browsers without time zone support fall through to the language.
  }
  for (const language of navigator.languages ?? [navigator.language]) {
    try {
      const region = new Intl.Locale(language).maximize().region;
      if (region) {
        return region;
      }
    } catch {
      // Ignore malformed language tags.
    }
  }
  return null;
}

/** The currency code BudgX supports for a region, or null. */
export function currencyForRegion(region: string | null): string | null {
  if (!region) {
    return null;
  }
  if (EURO_REGIONS.includes(region)) {
    return 'EUR';
  }
  return REGION_CURRENCIES[region] ?? null;
}

const TIME_ZONE_REGIONS: Record<string, string> = {
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'Asia/Dubai': 'AE',
  'Asia/Singapore': 'SG',
  'Asia/Karachi': 'PK',
  'Asia/Dhaka': 'BD',
  'Asia/Colombo': 'LK',
  'Asia/Riyadh': 'SA',
  'Asia/Qatar': 'QA',
  'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR',
  'Asia/Shanghai': 'CN',
  'Asia/Hong_Kong': 'HK',
  'Asia/Kuala_Lumpur': 'MY',
  'Asia/Jakarta': 'ID',
  'Asia/Manila': 'PH',
  'Asia/Bangkok': 'TH',
  'Europe/London': 'GB',
  'Australia/Sydney': 'AU',
  'Australia/Melbourne': 'AU',
  'Australia/Brisbane': 'AU',
  'Australia/Perth': 'AU',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Phoenix': 'US',
  'America/Los_Angeles': 'US',
  'America/Anchorage': 'US',
  'Pacific/Honolulu': 'US',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'America/Mexico_City': 'MX',
  'America/Sao_Paulo': 'BR',
  'Africa/Johannesburg': 'ZA',
  'Africa/Cairo': 'EG',
};

const REGION_CURRENCIES: Record<string, string> = {
  IN: 'INR',
  US: 'USD',
  GB: 'GBP',
  AE: 'AED',
  SG: 'SGD',
  PK: 'PKR',
  BD: 'BDT',
  LK: 'LKR',
  SA: 'SAR',
  QA: 'QAR',
  JP: 'JPY',
  KR: 'KRW',
  CN: 'CNY',
  HK: 'HKD',
  MY: 'MYR',
  ID: 'IDR',
  PH: 'PHP',
  TH: 'THB',
  AU: 'AUD',
  CA: 'CAD',
  MX: 'MXN',
  BR: 'BRL',
  ZA: 'ZAR',
  EG: 'EGP',
  CH: 'CHF',
  SE: 'SEK',
  NO: 'NOK',
  DK: 'DKK',
  PL: 'PLN',
  CZ: 'CZK',
  HU: 'HUF',
  RO: 'RON',
  TR: 'TRY',
  IL: 'ILS',
};

const EURO_REGIONS = [
  'AT',
  'BE',
  'CY',
  'DE',
  'EE',
  'ES',
  'FI',
  'FR',
  'GR',
  'HR',
  'IE',
  'IT',
  'LT',
  'LU',
  'LV',
  'MT',
  'NL',
  'PT',
  'SI',
  'SK',
];
