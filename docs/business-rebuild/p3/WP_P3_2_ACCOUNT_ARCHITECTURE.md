# WP-P3.2 — Account Architecture

- `biz.system_account`: global chart (account_code PK; ASSET/LIABILITY/EQUITY/REVENUE/EXPENSE/SUSPENSE; DEBIT/CREDIT).
- `biz.company_account`: company-enabled mappings (unique company_id+account_code; FK company + system_account).
- Helpers in `financial-accounts.ts` — no automatic enablement on company create; no opening balances; no journal auto-post.
- Visibility: no balance/profit APIs added.
