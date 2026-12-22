# Supabase backend

Login, sessions and per-user storage for the public web app. When
`REACT_APP_SUPABASE_URL` and `REACT_APP_SUPABASE_ANON_KEY` are set at build
time, the app asks people to sign in with an emailed 6-digit code, and keeps
each person's budget in their own private folder of the `budgets` storage
bucket. Without them, the app works exactly as before (local or own server).

- `migrations/` creates the bucket, the row level security rule (a user can
  only touch files under a folder named after their user id) and
  `delete_my_account()` for in-app account deletion.
- `functions/report-email` emails the monthly report, once or on a schedule.
  The app builds the page and saves it as `<user id>/report-YYYY-MM.html`; a
  database job runs every 15 minutes and sends what is due, only to the address
  the person logs in with. `report_emails` holds each person's schedule.
- `templates/code.html` is the sign-in email. It must show `{{ .Token }}`.
- `tests/isolation.mjs` signs in as two users and checks neither can read,
  change or delete the other's budget.

No project address, key or password belongs in this repository. Give the app its
two public values when you build it, and keep the rest as secrets in your own
Supabase project.

## Run it locally

```bash
npx supabase init
npx supabase start
eval "$(npx supabase status -o env)"
SUPABASE_URL=$API_URL SUPABASE_ANON_KEY=$ANON_KEY SUPABASE_SERVICE_ROLE_KEY=$SERVICE_ROLE_KEY \
  node supabase/tests/isolation.mjs
```

Run the last command after any change here.

## Use your own project

1. Run the files in `migrations/` in order.
2. Use `templates/code.html` for the "Confirm signup" and "Magic link" emails,
   with 6-digit codes.
3. For report emails, deploy `functions/report-email` with "Verify JWT" turned
   off (it checks the caller itself). Save its address in the database vault as
   `report_email_url`, and add your mail account as the function secrets
   `SMTP_USER` and `SMTP_PASS`.

Never put the service role key in the app.

## Known limits (first version)

- One saved budget per account. Other budgets on a device stay local only.
- The whole budget file is saved a few seconds after each change. If two
  devices edit at once, the second save is refused with a "reload" message
  instead of overwriting.
- The Gmail statement sync (`extras/cc-sync`) runs on your own server and is
  not part of the public app.
