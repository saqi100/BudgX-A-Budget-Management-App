# Security policy

BudgX holds people's financial data, so security reports are welcome and
handled first.

## Reporting a problem

Report it privately by replying to any BudgX sign-in email. Please don't open a
public issue for security problems.

Include what you found, how to reproduce it, and what an attacker could do
with it. You'll get a reply within a few days.

## What's in scope

- Reading, changing or deleting another person's budget or account.
- Getting around sign-in or session handling.
- Leaking secrets from the app or this repository.

The rules that keep each user's data separate live in
`supabase/migrations/` and are tested by `supabase/tests/isolation.mjs`.
