import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const SECRETS_FILE =
  process.env.CC_SECRETS_FILE ??
  join(homedir(), '.config', 'actual-cc', 'secrets.env');
export const DATA_DIR =
  process.env.CC_DATA_DIR ?? join(homedir(), 'actual-data', 'cc-sync');

/** Reads KEY=value lines. Values are never logged. */
export function readSecrets(file = SECRETS_FILE) {
  const env = {};
  for (const raw of readFileSync(file, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const i = line.indexOf('=');
    env[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return {
    user: env.GMAIL_USER,
    appPassword: (env.GMAIL_APP_PASSWORD ?? '').replace(/\s+/g, ''),
    pdfPasswords: Object.entries(env)
      .filter(([k, v]) => k.startsWith('PDF_PASSWORD_') && v)
      .map(([, v]) => v),
  };
}
