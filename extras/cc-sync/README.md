# cc-sync

A small service for the **Credit Cards** and **Loans** pages. It:

- reads card **alert emails** and **statement PDFs** from Gmail over IMAP, in
  read-only mode (it never sends, deletes, moves or marks mail),
- unlocks statement PDFs with the passwords in the secrets file,
- merges the alert and statement copies of each purchase so nothing is counted
  twice,
- reads uploaded card and loan statement PDFs.

It listens on the port the browser already uses for Actual and passes every
request through to the Actual server, except `/cc-api/*`. Those requests are
answered only when they carry a valid Actual login token.

The browser imports the transactions into Actual; this service never writes to
the budget.

## Setup

1. Create `~/.config/actual-cc/secrets.env` (mode `600`, outside this repo):

   ```
   GMAIL_USER=you@gmail.com
   GMAIL_APP_PASSWORD=<16-letter Google app password>
   PDF_PASSWORD_<ANY_NAME>=<statement PDF password>
   ```

   Each `PDF_PASSWORD_*` value is tried on every statement.

2. Install and start:

   ```sh
   mkdir -p ~/actual-cc/app && cp -r src package.json package-lock.json ~/actual-cc/app/
   (cd ~/actual-cc/app && npm ci --omit=dev)
   cp systemd/actual-cc.service ~/.config/systemd/user/
   # Actual itself moves to 127.0.0.1:5016; this service takes 5006.
   systemctl --user daemon-reload && systemctl --user enable --now actual-cc
   ```

Mail data is kept in `~/actual-data/cc-sync/state.json` (mode `600`).

## Supported emails

| Bank  | Alerts                          | Statement PDF |
| ----- | ------------------------------- | ------------- |
| HDFC  | card purchases, RuPay UPI spends | yes           |
| ICICI | purchases, payments received     | yes           |
| HSBC  | purchases (incl. foreign)        | yes, incl. card EMI plans |
| Other | —                                | generic parser (best effort) |

Foreign-currency alerts wait for the statement, which gives the rupee amount.

## Tests

```sh
npm test
```

The test data is made up.
