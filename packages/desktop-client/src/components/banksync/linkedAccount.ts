// Stored in the budget file, so it syncs across devices
export type LinkedAccountType = 'checking' | 'savings' | 'wallet';

export type LinkedAccountMeta = {
  // 'bank' and 'upi' were saved by earlier versions; read them with
  // linkedAccountType().
  type: LinkedAccountType | 'bank' | 'upi';
  provider: string; // bank name, or payment app
  detail?: string; // last 4 digits, or wallet ID
  extra?: string; // a note, or the bank the wallet pays from
  lastSynced?: number;
};

// The key keeps its original name so accounts added earlier are still found.
export const metaKey = (id: string) => `bank-upi-${id}` as const;

export function linkedAccountType(
  meta: Pick<LinkedAccountMeta, 'type'> | null | undefined,
): LinkedAccountType {
  switch (meta?.type) {
    case 'savings':
      return 'savings';
    case 'wallet':
    case 'upi':
      return 'wallet';
    default:
      return 'checking';
  }
}

/** A wallet ID is a handle, email, phone number or name@bank: no spaces. */
export function isValidWalletId(detail: string) {
  return /^\S{3,}$/.test(detail);
}

export function readJson<T>(value: string | null | undefined): T | null {
  try {
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
}
