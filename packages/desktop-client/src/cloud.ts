// Supabase-backed accounts: login, and each user's budget kept in their own
// private storage folder (see supabase/migrations). Off when no Supabase
// URL is configured, so local and self-hosted builds behave as before.
import { listen, send } from '@actual-app/core/platform/client/connection';
import * as monthUtils from '@actual-app/core/shared/months';
import { createClient } from '@supabase/supabase-js';
import { t } from 'i18next';

import { makeMonthlyReport } from '#util/monthlyReport';

const url = import.meta.env.REACT_APP_SUPABASE_URL;
const anonKey = import.meta.env.REACT_APP_SUPABASE_ANON_KEY;

export const cloudEnabled = Boolean(url && anonKey);
export const supabase = cloudEnabled ? createClient(url, anonKey) : null;

const BUCKET = 'budgets';
// ponytail: one cloud budget per user; other budgets on the device stay
// local only. Add a budgets table if users ask for several.
const FILE = 'budget.zip';
const OWNER_KEY = 'cloud-owner';
const BUDGET_KEY = 'cloud-budget-id';
const SYNCED_KEY = 'cloud-synced-at';
let dirty = false;

// Set while someone uses BudgX without an account (after importing a backup).
const GUEST_KEY = 'cloud-guest';
const PENDING_IMPORT_KEY = 'cloud-pending-import';

export function isGuest() {
  return localStorage.getItem(GUEST_KEY) === '1';
}

/** Use BudgX on this device only, optionally starting with a backup. */
export function startGuest({ withImport }: { withImport: boolean }) {
  localStorage.setItem(GUEST_KEY, '1');
  if (withImport) {
    sessionStorage.setItem(PENDING_IMPORT_KEY, '1');
  }
}

/** Back to the entry screen, for when the app can't start. Budgets on the
 * device are kept: a signed-in owner's for them, a guest's for whoever
 * logs in next (see restoreFromCloud). */
export async function leaveWithoutSaving() {
  localStorage.removeItem(GUEST_KEY);
  sessionStorage.removeItem(PENDING_IMPORT_KEY);
  await supabase!.auth.signOut({ scope: 'local' });
  window.location.reload();
}

/** What is known about the saved copy, for the startup error screen. */
export async function describeCloudState() {
  const who = (await hasSession())
    ? 'signed in'
    : isGuest()
      ? 'no account'
      : 'signed out';
  const savedAt = localStorage.getItem(SYNCED_KEY);
  const hasLocal = localStorage.getItem(BUDGET_KEY) != null;
  return `Sync: ${who}, last saved ${savedAt || 'never'}, budget on device: ${hasLocal ? 'yes' : 'no'}`;
}

/** True once, right after the guest asked to import a backup. */
export function takePendingImport() {
  const isPending = sessionStorage.getItem(PENDING_IMPORT_KEY) === '1';
  sessionStorage.removeItem(PENDING_IMPORT_KEY);
  return isPending;
}

let accountInitial = '';

/** First letter of the signed-in email, as last read; '' for guests. */
export function lastAccountInitial() {
  return accountInitial;
}

export async function readAccountInitial() {
  const { data } = (await supabase?.auth.getSession()) ?? {};
  accountInitial = data?.session?.user.email?.[0]?.toUpperCase() ?? '';
  return accountInitial;
}

export type CloudProfile = {
  email: string | null;
  joinedAt: string | null;
  /** When the budget was last saved to the account. */
  savedAt: string | null;
};

export async function readCloudProfile(): Promise<CloudProfile> {
  const { data } = (await supabase?.auth.getSession()) ?? {};
  const user = data?.session?.user;
  return {
    email: user?.email ?? null,
    joinedAt: user?.created_at ?? null,
    savedAt: (user && localStorage.getItem(SYNCED_KEY)) || null,
  };
}

export async function hasSession() {
  const { data } = await supabase!.auth.getSession();
  return data.session != null;
}

async function userId() {
  const { data } = await supabase!.auth.getSession();
  const id = data.session?.user.id;
  if (!id) {
    throw new Error('Not signed in');
  }
  return id;
}

async function cloudUpdatedAt(uid: string): Promise<string | null> {
  const { data, error } = await supabase!.storage
    .from(BUCKET)
    .list(uid, { search: FILE });
  if (error) {
    throw error;
  }
  return data.find(f => f.name === FILE)?.updated_at ?? null;
}

async function wipeLocalBudgets() {
  await send('close-budget');
  const budgets = await send('get-budgets');
  for (const b of budgets) {
    await send('delete-budget', { id: b.id });
  }
  localStorage.removeItem(BUDGET_KEY);
  localStorage.removeItem(SYNCED_KEY);
}

/**
 * Makes the device hold the signed-in user's budget and nobody else's.
 * Returns the local budget id to open, or null when there is none yet.
 */
export async function restoreFromCloud(): Promise<string | null> {
  const uid = await userId();

  // Someone who used BudgX before logging in keeps that budget on their
  // account. Budgets without an owner are a guest's too.
  if (isGuest() || !localStorage.getItem(OWNER_KEY)) {
    localStorage.removeItem(GUEST_KEY);
    const local = (await send('get-budgets'))[0];
    if (local) {
      const remoteAt = await cloudUpdatedAt(uid);
      const keepLocal =
        !remoteAt ||
        window.confirm(
          t(
            'Your account already has a saved budget. Replace it with the data on this device? Choose Cancel to keep the budget saved in your account.',
          ),
        );
      if (keepLocal) {
        localStorage.setItem(OWNER_KEY, uid);
        localStorage.setItem(BUDGET_KEY, local.id);
        // Allow this save to replace the account's older copy.
        localStorage.setItem(SYNCED_KEY, remoteAt ?? '');
        dirty = true;
        return local.id;
      }
    }
  }

  if (localStorage.getItem(OWNER_KEY) !== uid) {
    await wipeLocalBudgets();
    localStorage.setItem(OWNER_KEY, uid);
  }

  // The browser can lose the budget but keep the note that it was here.
  const savedId = localStorage.getItem(BUDGET_KEY);
  const budgets = await send('get-budgets');
  const localId = budgets.some(b => b.id === savedId) ? savedId : null;
  const remoteAt = await cloudUpdatedAt(uid);
  if (!remoteAt) {
    // Never uploaded, for example after a reload right after logging in.
    dirty = localId != null;
    return localId;
  }
  if (localId && remoteAt === localStorage.getItem(SYNCED_KEY)) {
    return localId;
  }

  // Cloud copy is newer (or this device has none): replace the local copy.
  const { data, error } = await supabase!.storage
    .from(BUCKET)
    .download(`${uid}/${FILE}`);
  if (error) {
    throw error;
  }
  if (localId) {
    await send('close-budget');
    await send('delete-budget', { id: localId });
  }
  const result = await send('import-budget', {
    type: 'actual',
    buffer: await data.arrayBuffer(),
    filename: FILE,
  });
  if (result.error || !result.id) {
    throw new Error(`Could not open your saved budget: ${result.error}`);
  }
  localStorage.setItem(BUDGET_KEY, result.id);
  localStorage.setItem(SYNCED_KEY, remoteAt);
  return result.id;
}

export type ReportEmail = {
  enabled: boolean;
  frequency: 'weekly' | 'monthly';
  /** Day of the month (1-28), or 1 (Monday) to 7 for weekly. */
  send_day: number;
  send_hour: number;
};

const DEFAULT_REPORT_EMAIL: ReportEmail = {
  enabled: false,
  frequency: 'monthly',
  send_day: 1,
  send_hour: 8,
};

const reportFile = (uid: string, month: string) =>
  `${uid}/report-${month}.html`;

/** Puts a finished report next to the budget, where the server that sends
 * the emails can pick it up. */
async function uploadReportPage(uid: string, month: string) {
  const page = await makeMonthlyReport(month);
  const { error } = await supabase!.storage
    .from(BUCKET)
    .upload(reportFile(uid, month), new Blob([page], { type: 'text/html' }), {
      upsert: true,
      contentType: 'text/html',
    });
  if (error) {
    throw error;
  }
}

async function removeReportPages(uid: string) {
  const { data, error } = await supabase!.storage
    .from(BUCKET)
    .list(uid, { search: 'report-' });
  if (error) {
    throw error;
  }
  if (data.length > 0) {
    const { error: removeError } = await supabase!.storage
      .from(BUCKET)
      .remove(data.map(file => `${uid}/${file.name}`));
    if (removeError) {
      throw removeError;
    }
  }
}

/** Keeps the pages a scheduled email may need up to date. */
async function refreshReportPages(uid: string) {
  const { settings } = await loadReportEmail();
  if (!settings.enabled) {
    return;
  }
  const month = monthUtils.currentMonth();
  await uploadReportPage(uid, monthUtils.prevMonth(month));
  await uploadReportPage(uid, month);
}

export async function loadReportEmail() {
  const { data, error } = await supabase!
    .from('report_emails')
    .select('enabled, frequency, send_day, send_hour, last_sent_on, last_error')
    .maybeSingle();
  if (error) {
    throw error;
  }
  const { last_sent_on, last_error, ...saved } = data ?? {};
  return {
    settings: { ...DEFAULT_REPORT_EMAIL, ...saved } as ReportEmail,
    lastSentOn: (last_sent_on ?? null) as string | null,
    lastError: (last_error ?? null) as string | null,
  };
}

/** Whether the server has a mail account to send from. */
export async function isReportEmailReady() {
  const { data, error } = await supabase!.functions.invoke('report-email', {
    body: { action: 'status' },
  });
  return !error && data?.ready === true;
}

export async function saveReportEmail(settings: ReportEmail) {
  const uid = await userId();
  const { error } = await supabase!.from('report_emails').upsert({
    ...settings,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  if (error) {
    throw error;
  }
  await (settings.enabled ? refreshReportPages(uid) : removeReportPages(uid));
}

/** Emails one month's report to the signed-in address straight away. */
export async function emailReportNow(
  month: string,
): Promise<'sent' | 'too_soon' | 'failed'> {
  await uploadReportPage(await userId(), month);
  const { error } = await supabase!.functions.invoke('report-email', {
    body: { action: 'now', month },
  });
  if (!error) {
    return 'sent';
  }
  return error.context?.status === 429 ? 'too_soon' : 'failed';
}

export async function signedInEmail() {
  const { data } = (await supabase?.auth.getSession()) ?? {};
  return data?.session?.user.email ?? null;
}

let saving: Promise<void> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Uploads the user's budget if it changed. Refuses to overwrite a newer
 * copy saved from another device. */
export async function saveToCloud(): Promise<void> {
  if (saving) {
    await saving;
  }
  // A budget that was never uploaded counts as unsaved.
  if (!dirty && localStorage.getItem(BUDGET_KEY)) {
    return;
  }
  saving = (async () => {
    const prefs = await send('load-prefs');
    if (!prefs?.id) {
      return;
    }
    const cloudId = localStorage.getItem(BUDGET_KEY);
    if (cloudId && cloudId !== prefs.id) {
      return;
    }
    const uid = await userId();
    const remoteAt = await cloudUpdatedAt(uid);
    if (remoteAt && remoteAt !== localStorage.getItem(SYNCED_KEY)) {
      throw new Error(
        'Your budget was changed on another device. Reload to get the latest copy.',
      );
    }
    dirty = false;
    const exported = await send('export-budget');
    if ('error' in exported || !exported.data) {
      dirty = true;
      throw new Error('Could not export the budget for saving.');
    }
    const { error } = await supabase!.storage
      .from(BUCKET)
      .upload(`${uid}/${FILE}`, exported.data, {
        upsert: true,
        contentType: 'application/zip',
      });
    if (error) {
      dirty = true;
      throw error;
    }
    localStorage.setItem(BUDGET_KEY, prefs.id);
    localStorage.setItem(SYNCED_KEY, (await cloudUpdatedAt(uid)) ?? '');
    // The budget is safe by now; a report that fails is made again next time.
    await refreshReportPages(uid).catch(e =>
      console.error('Could not save the monthly report', e),
    );
  })().finally(() => {
    saving = null;
  });
  await saving;
}

/** Saves a few seconds after each change, every 30 seconds if needed, and
 * when the app is hidden. */
export function startAutosave(onError: (e: Error) => void) {
  const save = () => saveToCloud().catch(onError);
  listen('sync-event', event => {
    if (event.type === 'applied') {
      dirty = true;
      clearTimeout(timer);
      timer = setTimeout(save, 5000);
    }
  });
  if (dirty) {
    timer = setTimeout(save, 5000);
  }
  setInterval(save, 30000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      void save();
    }
  });
}

export async function cloudSignOut() {
  if (!(await hasSession())) {
    // A guest's data only lives here; signing out leaves the device clean.
    if (
      !window.confirm(
        t(
          'You are not logged in, so this removes your budget from this device for good. Continue?',
        ),
      )
    ) {
      return;
    }
    await wipeLocalBudgets();
    localStorage.removeItem(GUEST_KEY);
    window.location.reload();
    return;
  }
  await saveToCloud();
  await wipeLocalBudgets();
  localStorage.removeItem(OWNER_KEY);
  await supabase!.auth.signOut();
  window.location.reload();
}

export async function deleteCloudAccount() {
  const uid = await userId();
  await removeReportPages(uid);
  const { error } = await supabase!.storage
    .from(BUCKET)
    .remove([`${uid}/${FILE}`]);
  if (error) {
    throw error;
  }
  const { error: rpcError } = await supabase!.rpc('delete_my_account');
  if (rpcError) {
    throw rpcError;
  }
  dirty = false;
  await wipeLocalBudgets();
  localStorage.removeItem(OWNER_KEY);
  await supabase!.auth.signOut({ scope: 'local' });
  window.location.reload();
}
