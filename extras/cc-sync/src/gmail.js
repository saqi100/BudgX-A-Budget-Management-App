// Read-only Gmail access over IMAP. Never changes, flags or deletes mail.
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';

import { htmlToText } from './util.js';

export async function withGmail(secrets, fn) {
  const client = new ImapFlow({
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
    auth: { user: secrets.user, pass: secrets.appPassword },
    logger: false,
  });
  await client.connect();
  try {
    const box = await client.mailboxOpen('[Gmail]/All Mail', { readOnly: true });
    return await fn({
      uidValidity: String(box.uidValidity),
      /** Gmail search syntax; returns UIDs. */
      search: query => client.search({ gmailRaw: query }, { uid: true }),
      /** Full parsed message, without marking it read. */
      fetch: async uid => {
        const msg = await client.fetchOne(
          String(uid),
          { source: true, uid: true },
          { uid: true },
        );
        const parsed = await simpleParser(msg.source);
        return {
          uid,
          ...parsed,
          text: parsed.text?.trim() ? parsed.text : htmlToText(parsed.html),
        };
      },
    });
  } finally {
    await client.logout().catch(() => {});
  }
}
