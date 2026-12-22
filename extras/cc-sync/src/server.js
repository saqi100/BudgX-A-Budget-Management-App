// Sits in front of the Actual server on the same port the browser already
// uses. Everything is passed through to Actual (including WebSockets),
// except /cc-api/*, which is answered here and only for requests carrying a
// valid Actual login token.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';

import { FilePasswordError, convertStatement } from './bankStatement.js';
import { DATA_DIR, SECRETS_FILE, readSecrets } from './config.js';
import { createTokenCache, decodePasswordHeader, httpError } from './http.js';
import { parseLoanStatement } from './loans.js';
import { PdfPasswordError, pdfToLines } from './pdf.js';
import { parseStatement } from './statements.js';
import {
  addStatement,
  loadState,
  readyTransactions,
  saveState,
} from './store.js';
import { syncGmail } from './sync.js';

const LISTEN_HOST = process.env.CC_LISTEN_HOST ?? '127.0.0.1';
const LISTEN_PORT = Number(process.env.CC_LISTEN_PORT ?? 5006);
const ACTUAL = new URL(process.env.CC_ACTUAL_URL ?? 'http://127.0.0.1:5016');
const AUTO_SYNC_MINUTES = Number(process.env.CC_AUTO_SYNC_MINUTES ?? 30);
const MAX_UPLOAD = 15 * 1024 * 1024;
// /cc-api answers within this time; reading Gmail or a big PDF can be slow.
const API_TIMEOUT_MS = Number(process.env.CC_API_TIMEOUT_MS ?? 120_000);

// Actual may be served over HTTPS (for example behind its own TLS).
const upstreamTransport = ACTUAL.protocol === 'https:' ? https : http;
const upstreamTarget = {
  host: ACTUAL.hostname,
  port: ACTUAL.port || (ACTUAL.protocol === 'https:' ? 443 : 80),
  ...(ACTUAL.protocol === 'https:' && { servername: ACTUAL.hostname }),
};

const log = msg => console.log(`[cc-sync] ${msg}`);
let state = loadState(DATA_DIR);
let running = null;

function runSync() {
  running ??= (async () => {
    try {
      const counts = await syncGmail(state, readSecrets(), log);
      log(`sync done: ${JSON.stringify(counts)}`);
      return counts;
    } catch (err) {
      // Never log the error's details: they could echo mail content.
      state.lastError = /auth|credential|login/i.test(String(err?.message))
        ? 'Gmail rejected the login. Check GMAIL_USER and GMAIL_APP_PASSWORD.'
        : 'Could not reach Gmail. Will retry.';
      log(`sync failed: ${state.lastError}`);
      throw err;
    } finally {
      saveState(DATA_DIR, state);
      running = null;
    }
  })();
  return running;
}

// ---- auth: reuse Actual's own login --------------------------------------

// sha256(token) -> expiry; bounded so random tokens can't grow it forever.
const validTokens = createTokenCache();
async function isLoggedIn(req) {
  const token = req.headers['x-actual-token'];
  if (typeof token !== 'string' || !token) return false;
  const key = createHash('sha256').update(token).digest('hex');
  if (validTokens.has(key)) return true;
  try {
    const res = await fetch(new URL('/account/validate', ACTUAL), {
      headers: { 'x-actual-token': token },
    });
    const body = await res.json();
    if (body?.status === 'ok' && body?.data?.validated) {
      validTokens.add(key);
      return true;
    }
  } catch {
    // fall through
  }
  return false;
}

// ---- /cc-api --------------------------------------------------------------

function send(res, status, body) {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json',
    'cache-control': 'no-store',
    'cross-origin-resource-policy': 'same-origin',
  });
  res.end(json);
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_UPLOAD) throw httpError(413, 'That file is too big.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** The password typed for this upload (if any), then the saved ones. */
function passwordsFor(req) {
  const typed = decodePasswordHeader(req.headers['x-pdf-password']);
  const saved = existsSync(SECRETS_FILE)
    ? (readSecrets().pdfPasswords ?? [])
    : [];
  return [...(typed ? [typed] : []), ...saved];
}

async function readPdf(req) {
  const data = await readBody(req);
  if (data.subarray(0, 5).toString() !== '%PDF-') {
    throw httpError(400, 'Not a PDF file.');
  }
  try {
    return await pdfToLines(data, passwordsFor(req));
  } catch (err) {
    if (err instanceof PdfPasswordError) {
      throw httpError(422, 'This PDF needs a password.', 'password');
    }
    throw err;
  }
}

function cardsView() {
  return Object.entries(state.cards).map(([key, c]) => ({
    key,
    issuer: c.issuer,
    last4: c.last4,
    cardName: c.cardName ?? null,
    latestStatement: c.statements[0] ?? null,
    emiPlans: c.emiPlans ?? [],
    pendingForeign: (state.transactions[key] ?? []).filter(
      t => t.amount == null && !t.notPosted,
    ).length,
  }));
}

async function api(req, res, path) {
  if (!(await isLoggedIn(req)))
    return send(res, 401, { error: 'Log in to Actual first.' });

  if (req.method === 'GET' && path === '/status') {
    const configured =
      existsSync(SECRETS_FILE) && Boolean(readSecrets().appPassword);
    return send(res, 200, {
      configured,
      syncing: Boolean(running),
      lastSync: state.lastSync,
      lastError: state.lastError,
      autoSyncMinutes: AUTO_SYNC_MINUTES,
    });
  }
  if (req.method === 'POST' && path === '/sync') {
    try {
      const counts = await runSync();
      return send(res, 200, { ok: true, counts, lastSync: state.lastSync });
    } catch {
      return send(res, 502, { error: state.lastError });
    }
  }
  if (req.method === 'GET' && path === '/cards') {
    return send(res, 200, { cards: cardsView() });
  }
  if (req.method === 'GET' && path === '/transactions') {
    const url = new URL(req.url, 'http://x');
    const key = `${url.searchParams.get('issuer')}-${url.searchParams.get('last4')}`;
    const since = url.searchParams.get('since') || undefined;
    return send(res, 200, {
      transactions: readyTransactions(state, key, since),
    });
  }
  if (req.method === 'POST' && path === '/statement') {
    const stmt = parseStatement(await readPdf(req));
    if (!stmt.last4 || stmt.transactions.length === 0) {
      return send(res, 422, {
        error:
          'No card transactions found in this PDF. Try the CSV or Excel statement instead.',
      });
    }
    const { key } = addStatement(state, stmt, 'upload');
    saveState(DATA_DIR, state);
    return send(res, 200, {
      issuer: stmt.issuer,
      last4: stmt.last4,
      cardName: stmt.cardName ?? null,
      transactions: readyTransactions(state, key),
    });
  }
  if (req.method === 'POST' && path === '/loan-statement') {
    return send(res, 200, { loan: parseLoanStatement(await readPdf(req)) });
  }
  if (req.method === 'POST' && path === '/bank-statement') {
    const data = await readBody(req);
    const name = new URL(req.url, 'http://x').searchParams.get('name') ?? '';
    const passwords = passwordsFor(req);
    let result;
    try {
      result = await convertStatement(data, name, passwords);
    } catch (err) {
      if (err instanceof FilePasswordError) {
        return send(res, 422, {
          error: 'This file needs a password.',
          code: 'password',
        });
      }
      return send(res, 422, {
        error: 'Could not read that file. Is it an Excel or PDF statement?',
      });
    }
    if (!result) {
      return send(res, 422, { error: 'No transactions found in this file.' });
    }
    return send(res, 200, result);
  }
  return send(res, 404, { error: 'Not found' });
}

// ---- pass-through to Actual -----------------------------------------------

function proxy(req, res) {
  const upstream = upstreamTransport.request(
    {
      ...upstreamTarget,
      method: req.method,
      path: req.url,
      headers: req.headers,
    },
    up => {
      res.writeHead(up.statusCode ?? 502, up.rawHeaders);
      up.pipe(res);
    },
  );
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain' });
    res.end('Actual server is not reachable.');
  });
  // The browser went away (closed tab, cancelled upload): stop the upstream
  // request too, instead of leaving it open.
  req.on('aborted', () => upstream.destroy());
  res.on('close', () => {
    if (!res.writableFinished) upstream.destroy();
  });
  req.pipe(upstream);
}

/** Raw HTTP response head for a socket that is not (yet) an HTTP response. */
function responseHead(statusCode, statusMessage, rawHeaders) {
  const lines = [`HTTP/1.1 ${statusCode} ${statusMessage ?? ''}`];
  for (let i = 0; i < rawHeaders.length; i += 2) {
    lines.push(`${rawHeaders[i]}: ${rawHeaders[i + 1]}`);
  }
  return `${lines.join('\r\n')}\r\n\r\n`;
}

// WebSocket (and other Upgrade) requests are passed through as raw sockets.
function proxyUpgrade(req, socket, head) {
  const upstream = upstreamTransport.request({
    ...upstreamTarget,
    method: req.method,
    path: req.url,
    headers: req.headers,
  });
  const fail = () => socket.destroy();
  socket.on('error', () => upstream.destroy());
  upstream.on('error', fail);
  upstream.on('response', up => {
    // Actual refused the upgrade: hand its answer back, then close.
    socket.end(responseHead(up.statusCode, up.statusMessage, up.rawHeaders));
    up.resume();
  });
  upstream.on('upgrade', (up, upSocket, upHead) => {
    socket.write(responseHead(up.statusCode, up.statusMessage, up.rawHeaders));
    if (upHead?.length) socket.write(upHead);
    if (head?.length) upSocket.write(head);
    upSocket.on('error', fail);
    socket.on('close', () => upSocket.destroy());
    upSocket.on('close', () => socket.destroy());
    upSocket.pipe(socket);
    socket.pipe(upSocket);
  });
  upstream.end();
}

const server = http.createServer(async (req, res) => {
  const path = (req.url ?? '/').split('?')[0];
  if (path === '/cc-api' || path.startsWith('/cc-api/')) {
    // The server has no overall request timeout (for proxied uploads), so
    // /cc-api requests get their own.
    const timer = setTimeout(() => {
      if (res.headersSent) return req.destroy();
      // Let the answer reach the browser, then drop the connection.
      res.once('finish', () => req.destroy());
      send(res, 503, { error: 'That took too long. Try again.' });
    }, API_TIMEOUT_MS);
    res.on('close', () => clearTimeout(timer));
    try {
      await api(req, res, path.slice('/cc-api'.length) || '/');
    } catch (err) {
      if (res.headersSent) return;
      send(res, err.status ?? 500, {
        error: err.status ? err.message : 'Something went wrong.',
        code: err.code,
      });
    }
    return;
  }
  proxy(req, res);
});
// Large budget uploads pass through to Actual, so Node's overall request
// timeout is off; Node has no per-request setting, so /cc-api requests get
// their own deadline above. headersTimeout still guards slow clients.
server.requestTimeout = 0;
server.on('upgrade', proxyUpgrade);
server.listen(LISTEN_PORT, LISTEN_HOST, () =>
  log(`listening on ${LISTEN_HOST}:${LISTEN_PORT}, Actual at ${ACTUAL.host}`),
);

if (AUTO_SYNC_MINUTES > 0) {
  const tick = () => {
    if (existsSync(SECRETS_FILE)) runSync().catch(() => {});
  };
  setTimeout(tick, 20_000);
  setInterval(tick, AUTO_SYNC_MINUTES * 60_000).unref();
}
