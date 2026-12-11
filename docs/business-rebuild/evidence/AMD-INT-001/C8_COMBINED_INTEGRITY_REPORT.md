# AMD-INT-001 / C8 — Combined Finance and Inventory Integrity Report

**Date:** 2026-12-11  
**Branch:** `business-v4-clean`  
**Exit Classification:** **PASS WITH GAPS — SHARED ENGINE CLOSURE CHECKPOINTED — SPECIFIC DEPENDENCIES REMAIN**

## Verified Runtime Integrity (Real PostgreSQL Disposable DB)

| # | Invariant | Verification Method | Result |
|---|-----------|---------------------|--------|
| 1 | Journal balance & zero `SUSPENSE` | SQL per-entry `SUM(debit_base - credit_base) = 0`, `SUSPENSE` count = 0 | **PASS** |
| 2 | Source uniqueness | `UNIQUE (company_id, source_command_id)` + duplicate invoice-line 409 | **PASS** |
| 3 | AR / AP reconciliation | GL `AR` == `SUM(obligation.outstanding_amount WHERE RECEIVABLE)`; GL `-AP` == `SUM(PAYABLE)` | **PASS** |
| 4 | Customer / Supplier advance reconciliation | GL `-CUSTOMER_ADVANCE` == `SUM(advance.remaining_amount WHERE CUSTOMER)`; GL `SUPPLIER_ADVANCE` == `SUM(SUPPLIER)` | **PASS** |
| 5 | Funding reconciliation | GL `CASH` >= 0; concurrent funding serialized (`NEGATIVE_CASH_BALANCE_FORBIDDEN`) | **PASS** |
| 6 | GRNI reconciliation | GL `-GRNI` == `SUM(acquisition_recognition.remaining_amount WHERE GRNI OPEN/PARTIAL)` | **PASS** |
| 7 | Pending receipt (IBR) reconciliation | GL `INVENTORY_PENDING_RECEIPT` == `SUM(acquisition_recognition.remaining_amount WHERE PENDING_RECEIPT OPEN/PARTIAL)` | **PASS** |
| 8 | Known-cost inventory valuation | Opening + receipts + price adj - COGS - loss + gain == GL `INVENTORY` | **PASS** |
| 9 | Price-adjustment conservation | `DEC-INT-PRICE-VAR-01` held/COGS/transfer/WIP/loss allocations sum to exact delta; FIFO layers immutable | **PASS** |
| 10 | FIFO quantity & cost conservation | `SUM(cost_layer.remaining_qty) == SUM(inventory_balance.on_hand_qty)` | **PASS** |
| 11 | Inventory gain / loss accounting | `INVENTORY_GAIN` & `INVENTORY_LOSS` nets match exact journal-backed adjustments | **PASS** |
| 12 | WIP allocation infrastructure | Shared clearing primitive verified via test fixture (`WIP = +50`, `EXPENSE = 0`) | **PASS (infra only; `AllocateProductionCost` deactivated)** |
| 13 | Restricted clearing balance | `EXPENSE_CLEARING` net == `0`; non-`JT_PRODUCTION_COST` posts rejected (`EXPENSE_CLEARING_RESTRICTED`) | **PASS** |
| 14 | Physical movement correction integrity | All 21 C5 mandatory acceptance scenarios verified on real Postgres | **PASS** |
| 15 | Combined settlement atomicity | All 27 C6 scenarios verified: 1 cash movement, 1 journal, multi-obligation + advance atomic | **PASS** |
| 16 | Tenant isolation | Cross-company reads/writes & idempotency replays rejected | **PASS** |
| 17 | Financial visibility | `ROLE-TPL-INVENTORY` denied `PERM-FIN-POST` (403) | **PASS** |
| 18 | Approval independence | Self-approval denied (403); component + whole-command D-12 policies enforced | **PASS** |
| 19 | Idempotency | Lost-response retry replays exact prior result with zero duplicate rows | **PASS** |
| 20 | Audit & Outbox | `audit.audit_record`, `events.domain_event`, `events.outbox_event` persisted 1:1 atomically | **PASS** |

## Remaining Explicit Dependencies (Why PASS WITH GAPS, not unconditional PASS)
1. **`AllocateProductionCost` remains DEACTIVATED (Classification B)**: Owning module `manufacturing_production` (`applicableMomentTypes: ["MANUFACTURING"]`, capabilities `MFG_COST_ALLOC` / `MFG_MANUAL_OVERHEAD`) is deferred to **P7 Manufacturing** (`DEC-INT-WIP-SPLIT-01`), and shared commercial expense posting (`RecordExpense` / `JT_EXPENSE`) is not yet activated in P3. Shared `EXPENSE_CLEARING` / WIP infrastructure primitive is verified, not operational command readiness.
2. **`REL-STAT-01` remains OPEN**: Statutory GST posting (GST on advances, ITC recoverability, place of supply, registration-sensitive inter-GSTIN transfers, international statutory rules, GST returns/filing) remains fail-closed.
3. **Production & offline release gates remain OPEN/DISABLED**: `REL-PROD-HOLD-01`, `REL-BIZ-ROUTES-01`, `REL-OFF-AUTHZ-01` (`DESIGN_LOCKED`), `REL-OFF-FIN-01`, `REL-OFF-INV-01`, `REL-OFF-MULTI-01`, `REL-EG-ACTIVATION-01` (`DISABLED`), `REL-EG-RETENTION-Legal-01`.

## Verification Summary
- Fresh disposable DB migration test (`reset-database.ts` + `migrate.ts --install-only` x2): **125 applied (`V001..V128`, V030/V103 skipped), 0 duplicates on repeat**.
- Individual Business test regression: **40 files / 264 tests / 264 PASS / 0 FAIL**.
- Combined Business test regression (without `--test-force-exit`): **40 files / 264 tests / 264 PASS / 0 FAIL / 0 CANCELLED / 0 SKIPPED in 11.76s**.
- `npx tsc --noEmit`: **PASS (0 errors)**.
- `npm run build`: **PASS**.
- `npm run migrate:check-order`: **PASS (128 entries cover all on-disk migrations)**.
- Architecture manifests: Freeze SHA-256 + all 5 amendment manifests (**119/119 files**) verified **0 mismatches**.
