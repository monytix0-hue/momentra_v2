# P3.2 Remaining Opening Contracts

Frozen title: **Money accounts and opening balances**.

## Canonical opening cash/bank commands

**None found** in `command-registry.json`.

Present related commands:

| Command | Status |
|---|---|
| RecordOpeningReceivable | Implemented (AMD-FIN-001) |
| RecordOpeningPayable | Implemented (AMD-FIN-001) |
| RecordOpeningStock | P4 inventory — blocked |

No `RecordOpeningCash`, `RecordOpeningBank`, or freeze `JT_OPENING_CASH` / `JT_OPENING_BANK` templates.

## Existing posting authority

| Item | Authority |
|---|---|
| System/company accounts CASH/BANK | V114 seed + company enablement — **READY** |
| Opening AR/AP journals | AMD-FIN-001 — **READY** |
| Opening cash/bank journals | **GENUINE GAP** — no freeze command or template |

## Illustrative proposal (NOT approved)

- Opening cash: Dr CASH / Cr EQUITY (+ OPENING_BALANCE classification)  
- Opening bank: Dr BANK / Cr EQUITY  
- Negative bank / overdraft liability: **must not invent** — needs product + accounting decision  
- Multiple bank accounts / FX: unresolved  
- Cutover date: reuse DEC-FIN-OPEN-DATE-01  

## Completeness impact

| Concern | Effect |
|---|---|
| Payment eligibility | Account eligibility only; unknown cash ≠ funded |
| Balance reporting | Must not claim verified zero |
| Opening equity | Incomplete without cash/bank/stock/other |
| Partial opening | Supported operationally; not a complete BS |

## Closure matrix (outstanding)

| Requirement | Authority | Status | Decision |
|---|---|---|---|
| Opening cash command + template | Missing | BLOCKED | DEC-FIN-OPEN-CASH-01 |
| Opening bank command + template | Missing | BLOCKED | DEC-FIN-OPEN-BANK-01 |
| Overdraft / negative bank | Missing | BLOCKED | DEC-FIN-OPEN-OD-01 |
| Multi-bank mapping | Missing | BLOCKED | DEC-FIN-OPEN-MULTI-BANK-01 |

Do **not** create `business-v1-p3-2-complete` until assigned opening cash/bank requirements pass.
