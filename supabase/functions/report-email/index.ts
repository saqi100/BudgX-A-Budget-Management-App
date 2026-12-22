// Emails the monthly report. It never builds one: the app leaves finished
// pages in the person's own storage folder, and this sends them to the
// address that person logs in with. See ../../README.md for the secrets.
import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@7';

const url = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

const smtpUser = Deno.env.get('SMTP_USER');
const smtpPass = Deno.env.get('SMTP_PASS');
const smtpHost = Deno.env.get('SMTP_HOST') ?? 'smtp.gmail.com';
const smtpPort = Number(Deno.env.get('SMTP_PORT') ?? 465);
const from = Deno.env.get('SMTP_FROM') ?? smtpUser;
const isReady = Boolean(smtpUser && smtpPass);

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}

type Report = {
  user_id: string;
  email: string;
  month: string;
  stop_token?: string;
};

/** Sends one report. Returns 'no_report' when the app never made that month. */
async function sendReport(report: Report) {
  const { data, error } = await admin.storage
    .from('budgets')
    .download(`${report.user_id}/report-${report.month}.html`);
  if (error || !data) return 'no_report';
  if (data.size > 1_000_000) throw new Error('Report is too large');
  const page = await data.text();

  const name = new Date(`${report.month}-15T00:00:00Z`).toLocaleDateString(
    'en-GB',
    { month: 'long', year: 'numeric', timeZone: 'UTC' },
  );
  const stopUrl = `${url}/functions/v1/report-email?stop=${report.stop_token}`;
  const transport = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: { user: smtpUser, pass: smtpPass },
  });
  await transport.sendMail({
    from: { name: 'BudgX', address: from! },
    to: report.email,
    subject: `Your BudgX report for ${name}`,
    text: `Your BudgX report for ${name} is attached. Open it in any browser.`,
    html: page,
    attachments: [
      {
        filename: `budgx-report-${report.month}.html`,
        content: page,
        contentType: 'text/html; charset=utf-8',
      },
    ],
    // Mail apps show their own "Unsubscribe" button for these.
    headers: report.stop_token
      ? {
          'List-Unsubscribe': `<${stopUrl}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        }
      : {},
  });
  return 'sent';
}

async function sendDue() {
  if (!isReady) return reply({ error: 'not_configured' }, 503);
  const { data, error } = await admin.rpc('claim_due_reports');
  if (error) throw error;
  const reports = data as Report[];
  let sent = 0;
  for (const report of reports) {
    let update: { last_error: string | null; last_sent_on?: null };
    try {
      const result = await sendReport(report);
      if (result === 'sent') sent++;
      update = { last_error: result === 'sent' ? null : result };
    } catch (e) {
      console.error('report email failed', e instanceof Error ? e.message : e);
      // Not marked as sent, so the next run tries again until the day ends.
      update = { last_error: 'failed', last_sent_on: null };
    }
    await admin
      .from('report_emails')
      .update(update)
      .eq('user_id', report.user_id);
  }
  return reply({ sent, due: reports.length });
}

async function sendNow(email: string, userId: string, month: unknown) {
  if (!isReady) return reply({ error: 'not_configured' }, 503);
  if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return reply({ error: 'bad_month' }, 400);
  }
  const { data: isAllowed, error } = await admin.rpc('claim_manual_report', {
    uid: userId,
  });
  if (error) throw error;
  if (!isAllowed) return reply({ error: 'too_soon' }, 429);
  const result = await sendReport({ user_id: userId, email, month });
  return result === 'sent'
    ? reply({ sent: 1 })
    : reply({ error: 'no_report' }, 404);
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'method' }, 405);
  try {
    // "Unsubscribe" pressed in a mail app.
    const stop = new URL(req.url).searchParams.get('stop');
    if (stop) {
      if (!/^[0-9a-f-]{36}$/.test(stop)) return reply({ error: 'bad' }, 400);
      const { error } = await admin
        .from('report_emails')
        .update({ enabled: false })
        .eq('stop_token', stop);
      if (error) throw error;
      return reply({ stopped: true });
    }

    const body = await req.json().catch(() => ({}));
    const secret = req.headers.get('x-report-secret');
    if (secret) {
      const { data: isJob } = await admin.rpc('is_report_job', {
        given: secret,
      });
      return isJob ? await sendDue() : reply({ error: 'forbidden' }, 403);
    }

    const token = req.headers.get('Authorization')?.replace('Bearer ', '');
    const { data } = await admin.auth.getUser(token ?? '');
    const user = data.user;
    if (!user?.email) return reply({ error: 'signed_out' }, 401);
    if (body.action === 'status') return reply({ ready: isReady });
    if (body.action === 'now') {
      return await sendNow(user.email, user.id, body.month);
    }
    return reply({ error: 'unknown_action' }, 400);
  } catch (e) {
    console.error('report email failed', e instanceof Error ? e.message : e);
    return reply({ error: 'failed' }, 500);
  }
});
