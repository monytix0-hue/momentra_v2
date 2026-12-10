# F-P32-OPEN Exit Gate

## Scope
AMD-FIN-002 remaining WP-P3.2 opening cash/bank + funding recording integrity + risk matrix activation for approved predicates.

## Architecture authority
- Freeze: `business-v1-architecture-freeze` / `c85b4cda437971cfebe43bf0b93b78fe56e97af2`
- AMD-FIN-002: `business-v1-amd-fin-002-architecture`
- Prior: AMD-FIN-001, settlement foundation, risk UNAVAILABLE correction preserved

## Database
- Migration: `V118__biz_amd_fin_002_accounts_opening_cash_bank.sql`
- System accounts: **13** (added CUSTOMER_ADVANCE, SUPPLIER_ADVANCE, TAX_PAYABLE, TAX_RECOVERABLE)
- Multi-bank: `account_instance_key` + unique `(company_id, account_code, account_instance_key)`
- Table: `biz.opening_account_evidence` (UNKNOWN | VERIFIED_ZERO | AMOUNT)
- Biz tables: **26**
- V103 executions: **0**

## Commands / events
- Executable commands: **35** (+ RecordOpeningCash, RecordOpeningBank)
- Architecture persistent: **133** (+ RecordSupplierAdvance reserved for F-P34)
- Registered events: **32** (+ OpeningCashRecorded, OpeningBankRecorded)

## Posting
- JT_OPENING_CASH / JT_OPENING_BANK: Dr CASH|BANK / Cr EQUITY, OPENING_BALANCE
- UNKNOWN / VERIFIED_ZERO: durable evidence, **no** zero journal
- BANK requires `companyAccountId` (no resolve-from-code)
- PaySomeone funding: unknown ≠ zero; negative cash/bank blocked; no INITIATE_PAYMENT

## Risk
- Classifier version: `amd-fin-002.risk.v1`
- Opening cash/bank with eligible facts → MEDIUM; missing facts → UNAVAILABLE

## Acceptance (executed)
Positive cash/bank, verified zero, unknown, negative cash/bank reject, duplicate, multi-bank, cross-company, wrong currency, missing cutover, journal balance, idempotency, concurrent opening (one 200 / one 409).

## Regression
Targeted biz suite re-run sequential with force-exit after inventory assertion updates. Full comparable suite should be re-executed before P3.8.

## Exit
**SCOPED CHECKPOINT** — opening cash/bank runtime authorized and verified.

Tag suggestion: `business-v1-p3-2-opening-cash-bank`

Full `business-v1-p3-2-complete` deferred until F-P34–F-P38 close remaining Finance packages that share P3.2 funding/account catalog obligations (advance accounts seeded but not yet executable; tax/FX/corrections pending).
