# AMD-FIN-002 — Approved Decisions

Product owner authorization 2026-12-10. Supersedes proposal-only recommendations where stated.

| Decision ID | Selection |
|---|---|
| DEC-FIN-OPEN-CASH-01 | `RecordOpeningCash` + `JT_OPENING_CASH` Dr CASH / Cr EQUITY + OPENING_BALANCE |
| DEC-FIN-OPEN-BANK-01 | `RecordOpeningBank` + `JT_OPENING_BANK` Dr BANK / Cr EQUITY; companyAccountId required |
| DEC-FIN-OPEN-ZERO-01 | UNKNOWN \| VERIFIED_ZERO \| AMOUNT; verified-zero = durable evidence, **no** zero journal |
| DEC-FIN-OPEN-NEG-CASH-01 | Reject negative physical cash; approval cannot override |
| DEC-FIN-OPEN-OD-01 | **Alt 2** — no overdraft facility; no OVERDRAFT_LIABILITY; no negative opening bank |
| DEC-FIN-OPEN-MULTI-BANK-01 | Multiple company bank accounts; resolve `companyAccountId` |
| DEC-FIN-FUND-01 | **Recording-only** V1; no external payment initiation; completed recording vs planning vs initiation-deferred |
| DEC-FIN-ADV-LIAB-01 | CUSTOMER_ADVANCE liability; JT_ADVANCE_IN |
| DEC-FIN-ADV-ASSET-01 | SUPPLIER_ADVANCE asset; `RecordSupplierAdvance` + JT_ADVANCE_OUT |
| Advance apply | JT_ADVANCE_APPLY_AR / JT_ADVANCE_APPLY_AP via AllocateAdvance |
| DEC-FIN-ALLOC-MULTI-01 | Explicit user-selected multi-obligation allocations only |
| DEC-FIN-OVERPAY-01 | Excess→advance only with explicit confirmation + exact cash reconciliation |
| DEC-FIN-TAX-ACCT-01 | TAX_PAYABLE + TAX_RECOVERABLE; recorded input ≠ ITC |
| DEC-FIN-REV-ALIAS-01 | SALES fulfills frozen REVENUE role (explicit alias) |
| DEC-FIN-TAX-SUSPENSE-01 | Reuse SUSPENSE + mandatory tax-classification dimension; restricted incomplete-tax only |
| DEC-FIN-TAX-ROUND-01 | Infrastructure only; statutory rules STATUTORY_REVIEW_REQUIRED |
| DEC-FIN-TAX-POS-01 | Infrastructure only; India adapter first; REL-STAT-01 OPEN |
| DEC-FIN-RISK-MATRIX-01 | `amd-fin-002.risk.v1` exact command classes (see RISK_CLASSIFIER_CONTRACT.md) |

## Explicitly rejected / deferred

- OVERDRAFT_LIABILITY / negative bank openings
- INITIATE_PAYMENT external execution
- Automatic oldest-first allocation
- Silent auto-advance
- Invented statutory GST rates/POS/rounding
- P4 inventory engines
- Duplicate REVENUE book alongside SALES
