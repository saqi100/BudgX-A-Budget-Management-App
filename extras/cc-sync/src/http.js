// Small helpers for server.js, kept apart so tests can load them without
// starting the server.

/** An error answered with this HTTP status and message. */
export function httpError(status, message, code) {
  return Object.assign(new Error(message), { status, code });
}

/**
 * The password typed for an upload, sent URI-encoded in a header. A
 * malformed value (a stray `%`) is the client's mistake: answer 400.
 */
export function decodePasswordHeader(value) {
  if (typeof value !== 'string' || !value) return null;
  try {
    return decodeURIComponent(value);
  } catch {
    throw httpError(400, 'The password could not be read. Type it again.');
  }
}

/**
 * Remembers recently validated login tokens (by hash) for `ttlMs`, so each
 * request doesn't ask Actual again. Holds at most `max` entries: expired
 * ones are dropped first, then the oldest.
 */
export function createTokenCache({
  max = 500,
  ttlMs = 5 * 60 * 1000,
  now = Date.now,
} = {}) {
  const expiries = new Map(); // key -> expiry; insertion order = age

  const prune = () => {
    const time = now();
    for (const [key, expiry] of expiries) {
      if (expiry <= time) expiries.delete(key);
    }
    while (expiries.size >= max) {
      expiries.delete(expiries.keys().next().value);
    }
  };

  return {
    has(key) {
      const expiry = expiries.get(key);
      if (expiry === undefined) return false;
      if (expiry > now()) return true;
      expiries.delete(key);
      return false;
    },
    add(key) {
      expiries.delete(key);
      prune();
      expiries.set(key, now() + ttlMs);
    },
    get size() {
      return expiries.size;
    },
  };
}
