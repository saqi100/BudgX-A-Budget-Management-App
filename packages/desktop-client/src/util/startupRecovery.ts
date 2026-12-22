import {
  describeBackend,
  stopBrowserBackend,
} from '@actual-app/core/platform/client/browser-preload';

const DIRECT_KEY = 'budgx.direct-start';
// One channel for both directions: a channel never hears its own messages.
const resetChannel = new BroadcastChannel('budgx-reset');
const DELETE_TIMEOUT_MS = 8000;

/** Reloads and, once, starts the database without waiting for other tabs. */
export function retryStartup() {
  sessionStorage.setItem(DIRECT_KEY, '1');
  window.location.reload();
}

export function takeDirectStart() {
  const isDirect = sessionStorage.getItem(DIRECT_KEY) === '1';
  sessionStorage.removeItem(DIRECT_KEY);
  return isDirect;
}

/** Other open tabs hold the database open; they reload to let it go. */
export function listenForReset() {
  resetChannel.onmessage = () => {
    stopBrowserBackend();
    window.location.reload();
  };
}

function deleteDatabase(name: string) {
  return new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(name);
    // "blocked" is not the end: it finishes once the other tabs let go.
    const timer = setTimeout(
      () => reject(new Error(`${name} is still in use`)),
      DELETE_TIMEOUT_MS,
    );
    req.onsuccess = () => {
      clearTimeout(timer);
      resolve();
    };
    req.onerror = () => {
      clearTimeout(timer);
      reject(req.error ?? new Error(`Could not delete ${name}`));
    };
  });
}

async function databaseList() {
  return (await indexedDB.databases?.()) ?? [{ name: 'actual', version: 0 }];
}

/**
 * Deletes everything BudgX keeps on this device except the sign-in, so the
 * budget saved in the account downloads again. Throws if anything is left.
 */
export async function resetLocalData() {
  stopBrowserBackend();
  resetChannel.postMessage('reset');

  await Promise.all(
    (await databaseList()).map(db => db.name && deleteDatabase(db.name)),
  );
  const files = await navigator.storage?.getDirectory?.().catch(() => null);
  if (files) {
    for await (const name of files.keys()) {
      await files.removeEntry(name, { recursive: true });
    }
  }

  // An old cached copy of the app goes too.
  const registrations =
    (await navigator.serviceWorker?.getRegistrations()) ?? [];
  await Promise.all(registrations.map(r => r.unregister()));
  for (const key of (await window.caches?.keys()) ?? []) {
    await caches.delete(key);
  }

  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith('sb-')) {
      localStorage.removeItem(key);
    }
  }
}

/** Facts about this device for a screenshot. No personal data. */
export async function startupDiagnostics() {
  const databases = await databaseList().catch(() => []);
  const names = databases.map(db => `${db.name} v${db.version}`).join(', ');
  const isControlled = navigator.serviceWorker?.controller != null;
  return [
    `App: ${window.Actual?.ACTUAL_VERSION}${isControlled ? ' (cached)' : ''}`,
    `Backend: ${describeBackend()}`,
    `Databases: ${names || 'none'}`,
    `Isolated: ${window.crossOriginIsolated}, online: ${navigator.onLine}`,
  ];
}
