// Synced-pref keys that mark an account as a credit card or a loan.
export const ccKey = (accountId: string) => `cc-card-${accountId}` as const;
export const loanKey = (accountId: string) => `loan-${accountId}` as const;
export const savingKey = (accountId: string) => `saving-${accountId}` as const;
export const FIRE_SETTINGS_KEY = 'fire-settings' as const;
