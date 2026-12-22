// One pass over Gmail: new alert emails, then new statement PDFs.
import { ALERT_QUERIES, parseAlert } from './alerts.js';
import { withGmail } from './gmail.js';
import { pdfToLines } from './pdf.js';
import { STATEMENT_QUERIES, parseStatement } from './statements.js';
import { addAlert, addStatement } from './store.js';

const FIRST_SYNC_DAYS = 120;

function gmailDate(d) {
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}

export async function syncGmail(state, secrets, log = () => {}) {
  const since = state.lastSync
    ? new Date(Date.parse(state.lastSync) - 3 * 86400000)
    : new Date(Date.now() - FIRST_SYNC_DAYS * 86400000);
  const after = ` after:${gmailDate(since)}`;
  const counts = { alerts: 0, statements: 0, transactions: 0, unreadablePdfs: 0 };

  await withGmail(secrets, async gmail => {
    if (state.uidValidity !== gmail.uidValidity) {
      state.uidValidity = gmail.uidValidity;
      state.processed = {};
    }
    const fresh = async query =>
      (await gmail.search(query + after)).filter(uid => !state.processed[uid]);

    for (const query of ALERT_QUERIES) {
      for (const uid of await fresh(query)) {
        const msg = await gmail.fetch(uid);
        const alert = parseAlert(msg.text ?? '');
        if (alert && addAlert(state, alert, msg.messageId ?? `uid:${uid}`)) {
          counts.alerts++;
        }
        state.processed[uid] = 1;
      }
    }

    for (const query of STATEMENT_QUERIES) {
      for (const uid of await fresh(query)) {
        const msg = await gmail.fetch(uid);
        let unreadable = false;
        for (const file of msg.attachments ?? []) {
          if (!/\.pdf$/i.test(file.filename ?? '') && !/pdf/i.test(file.contentType)) continue;
          try {
            const stmt = parseStatement(await pdfToLines(file.content, secrets.pdfPasswords));
            if (!stmt.last4) continue; // e.g. a terms & conditions PDF
            const { added } = addStatement(state, stmt, 'gmail');
            counts.statements++;
            counts.transactions += added;
          } catch (err) {
            unreadable = true;
            log(`Could not read a statement PDF (${err.constructor.name})`);
          }
        }
        if (unreadable) counts.unreadablePdfs++;
        // Retry PDFs that failed (e.g. the password is added later).
        else state.processed[uid] = 1;
      }
    }
  });

  state.lastSync = new Date().toISOString();
  state.lastError = null;
  return counts;
}
