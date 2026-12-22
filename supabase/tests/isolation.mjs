// Two-user isolation check: user B must not see, change or delete user A's
// budget. Run against any Supabase project (local: `npx supabase start`):
//   SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... \
//     node supabase/tests/isolation.mjs
// The service role key is used only here to create and remove test users.
import assert from 'node:assert/strict';

import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY);
const BUCKET = 'budgets';

async function makeUser(tag) {
  const email = `isolation-${tag}-${Date.now()}@example.com`;
  const password = crypto.randomUUID();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  assert.ifError(error);
  const client = createClient(url, anonKey, {
    auth: { persistSession: false },
  });
  const signIn = await client.auth.signInWithPassword({ email, password });
  assert.ifError(signIn.error);
  return { id: data.user.id, client };
}

const a = await makeUser('a');
const b = await makeUser('b');
const aFile = `${a.id}/budget.zip`;

try {
  const up = await a.client.storage
    .from(BUCKET)
    .upload(aFile, new Blob(['a-secret']), { upsert: true });
  assert.ifError(up.error);

  const own = await a.client.storage.from(BUCKET).download(aFile);
  assert.ifError(own.error);
  assert.equal(await own.data.text(), 'a-secret');

  const list = await b.client.storage.from(BUCKET).list(a.id);
  assert.deepEqual(list.data ?? [], [], 'B can list A folder');

  const read = await b.client.storage.from(BUCKET).download(aFile);
  assert.ok(read.error, 'B can read A budget');

  const write = await b.client.storage
    .from(BUCKET)
    .upload(aFile, new Blob(['b-was-here']), { upsert: true });
  assert.ok(write.error, 'B can overwrite A budget');

  await b.client.storage.from(BUCKET).remove([aFile]);
  const still = await a.client.storage.from(BUCKET).download(aFile);
  assert.ifError(still.error);
  assert.equal(await still.data.text(), 'a-secret', 'B changed A budget');

  const anon = createClient(url, anonKey);
  const anonRead = await anon.storage.from(BUCKET).download(aFile);
  assert.ok(anonRead.error, 'signed-out visitor can read A budget');

  // Report emails: own settings only, and none of the server's own columns.
  const settings = {
    enabled: true,
    frequency: 'monthly',
    send_day: 5,
    send_hour: 8,
    timezone: 'Asia/Kolkata',
  };
  const table = c => c.from('report_emails');
  for (let i = 0; i < 2; i++) {
    assert.ifError((await table(a.client).upsert(settings)).error);
  }
  const bSees = await table(b.client).select('user_id');
  assert.deepEqual(bSees.data, [], 'B can see A report settings');
  await table(b.client).update({ enabled: false }).eq('user_id', a.id);
  const aRow = await table(a.client).select('enabled, last_sent_on').single();
  assert.equal(aRow.data.enabled, true, 'B switched off A report');
  const forA = await table(b.client).insert({ ...settings, user_id: a.id });
  assert.ok(forA.error, 'B can write a row for A');
  const token = await table(a.client).select('stop_token');
  assert.ok(token.error, 'stop token is readable');
  const mark = await table(a.client).upsert({ last_sent_on: null });
  assert.ok(mark.error, 'user can clear the sent mark');
  const zone = await table(a.client).upsert({
    ...settings,
    timezone: 'Nowhere/X',
  });
  assert.ok(zone.error, 'unknown time zone accepted');
  const anonSees = await table(anon).select('user_id');
  assert.ok(anonSees.error, 'signed-out visitor can read report settings');
  for (const [name, args] of [
    ['claim_due_reports', {}],
    ['claim_manual_report', { uid: a.id }],
    ['is_report_job', { given: 'x' }],
  ]) {
    const call = await a.client.rpc(name, args);
    assert.ok(call.error, `user can call ${name}`);
  }

  // Due on the 5th from 08:00 in India (02:30 UTC), once, for last month.
  const due = async moment => {
    const { data, error } = await admin.rpc('claim_due_reports', { moment });
    assert.ifError(error);
    return data.filter(r => r.user_id === a.id).map(r => r.month);
  };
  assert.deepEqual(await due('2027-01-04T06:00:00Z'), [], 'a day early');
  assert.deepEqual(await due('2027-01-05T02:15:00Z'), [], 'an hour early');
  assert.deepEqual(await due('2027-01-05T02:30:00Z'), ['2026-12']);
  assert.deepEqual(await due('2027-01-05T02:45:00Z'), [], 'sent twice');
  assert.deepEqual(await due('2027-02-05T02:30:00Z'), ['2027-01']);
  const weekly = { ...settings, frequency: 'weekly', send_day: 1 };
  assert.ifError((await table(a.client).upsert(weekly)).error);
  // Monday 1 March 2027: the week that ended was in February.
  assert.deepEqual(await due('2027-03-01T02:30:00Z'), ['2027-02']);
  assert.deepEqual(await due('2027-03-02T02:30:00Z'), [], 'not a Monday');

  const now = () => admin.rpc('claim_manual_report', { uid: b.id });
  assert.equal((await now()).data, true);
  assert.equal((await now()).data, false, 'can email again straight away');

  // Account deletion removes only the caller.
  const del = await b.client.rpc('delete_my_account');
  assert.ifError(del.error);
  const gone = await admin.auth.admin.getUserById(b.id);
  assert.ok(gone.error || !gone.data.user, 'B still exists after deletion');
  const kept = await admin.auth.admin.getUserById(a.id);
  assert.equal(kept.data.user?.id, a.id, 'deleting B removed A');

  console.log('isolation check passed');
} finally {
  await admin.storage.from(BUCKET).remove([aFile]);
  await admin.auth.admin.deleteUser(a.id);
  await admin.auth.admin.deleteUser(b.id);
}
