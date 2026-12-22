<p align="center">
  <img src=".github/readme/icon.png" width="96" alt="BudgX icon" />
</p>

<h1 align="center">BudgX</h1>

<p align="center">A smart app for budgeting and managing your finances.</p>

<p align="center">
  <img src=".github/readme/home.png" width="250" alt="Home: what is over plan this month and where the money is going" />
  <img src=".github/readme/activity.png" width="250" alt="Activity: money in and out, day by day" />
  <img src=".github/readme/budget.png" width="250" alt="Budget: planned, spent and left for each category" />
</p>
<p align="center">
  <img src=".github/readme/insights.png" width="250" alt="Insights: monthly summary with spent, left and saved" />
  <img src=".github/readme/add-money.png" width="250" alt="Add money: keypad with category buttons" />
  <img src=".github/readme/dark.png" width="250" alt="Home in dark mode" />
</p>

<p align="center"><sub>Screenshots use made-up example data.</sub></p>

## What it does

- **Home.** What's left to spend this month, how much that is per day, and a
  **Fix it** button when a category goes over.
- **Quick add.** Tap **+**, type the amount, pick a category. You can undo it.
- **Budget.** Set a monthly limit for each category. Rupees and the lakh format
  are used in India; other regions start with their own currency.
- **Statements.** Upload a bank statement as PDF, Excel or CSV. BudgX finds the
  columns or asks you to choose them, and skips entries you already have.
- **Insights.** A monthly summary, spending by category, a calendar, and custom
  dates up to a year. Share a report or get it by email.
- **Cards and loans.** Credit used, amounts due, EMIs paid and what you still owe.
- **Savings and FIRE.** Goals for deposits, PPF and funds, plus a calculator for
  when you could retire early.
- **Private.** Hide all amounts with the eye button. Log in with an emailed code
  to use your budget on any device, or try it without an account.

## How it's built

React and TypeScript, with one build for web and phones. The budget lives in a
database on your device. When you log in, a copy is saved to storage that only
your account can read, using Supabase. A full help guide comes with the app at
`/help/`.

## Run it yourself

Needs Node.js 22+ and Yarn 4.

```bash
yarn install
yarn start            # http://localhost:3001
```

This runs without login, with data kept on your device. To add login, use your
own Supabase project: see [`supabase/README.md`](supabase/README.md), then build
with your own values.

```bash
REACT_APP_SUPABASE_URL=... REACT_APP_SUPABASE_ANON_KEY=... yarn build:browser
```

The result in `packages/desktop-client/build` is a plain website you can host
anywhere. Never commit keys or `.env` files.

Before sending a change, run `yarn typecheck`, `yarn lint:fix` and `yarn test`.

## Security

Found a problem? See [`SECURITY.md`](SECURITY.md).

## License

© 2026 Syed Saqlain. Released under the [MIT License](LICENSE).
