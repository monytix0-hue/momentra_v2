# AMD-INT-001 — C2–C5 checkpoint status (uncommitted working tree)

Status: **PARTIAL — not a checkpoint PASS.** C2/C3/C4/C5 are partially implemented and
partially verified. C6, C7 and C8 are not started. Commit `b0e798c5` holds the C1–C5 partial
work. No tag is issued. C6 overpay hunks remain uncommitted in the working tree.

## Environment (disposable only)

- PostgreSQL: `momentra-test-postgres` (127.0.0.1:55432), database `momentra_wp_p21_test`,
  instance marker `momentra-local-disposable-wp-p21`.
- Redis: `momentra-wp-p29-redis` (127.0.0.1:56379). No remote DB or Redis touched.
- V128 applied to the disposable DB inside one transaction, ledger row inserted with
  SHA-256 `d1af11eb7b9f630943ff9b771802b4b7382c14df4b564a8fcb804855f31923e4`
  (same hashing as `scripts/migrate.ts`). The migrator was not run because it loads
  `backend/.env`. V103 executions: 0.

## Verification

| Gate | Result |
|---|---|
| `npx tsc --noEmit` (backend/typescript) | exit 0 |
| Business suite, 33 files, run per file | 33/33 files exit 0 |
| Business tests | **234 PASS / 0 FAIL** (prior baseline 224 + 10 new AMD-INT-001 acceptance tests) |

Single combined `tsx --test tests/biz-*.test.ts` hangs after `biz-authorization.test.ts`
(known harness issue). Per-file execution is used instead.

## Per-command state

| Item | Command / path | State | Evidence |
|---|---|---|---|
| DEC-INT-GRNI-01 | ReceiveGoods known-cost → JT_GRNI_RECEIPT (Dr INVENTORY / Cr GRNI) | Verified | `biz-amd-int-001-acquisition` test 1; `biz-fulfilment` updated |
| GRNI explicit-line match | RecordPurchase MATCH_GRNI (Dr GRNI / Cr AP) | Verified | acquisition test 2 (status MATCHED, GRNI net 0) |
| Partial match bound | MATCH_QTY_EXCEEDED on PARTIAL recognition | Verified | acquisition test 4 |
| Closed recognition | RECOGNITION_NOT_GRNI on MATCHED | Verified | acquisition test 2 |
| Price variance | PRICE_VARIANCE_BLOCKED on mismatch, GRNI not consumed | Verified (block only) | acquisition test 3 |
| DEC-INT-PRICE-VAR-01 price adjustment (JT_ACQ_PRICE_ADJ_HELD/ISSUED) | not implemented; variance is blocked, not adjusted | **Open** | — |
| DEC-INT-IBR-01 pending receipt (Dr INVENTORY_PENDING_RECEIPT / Cr AP, no movement) | RecordPurchase PENDING_RECEIPT | Verified | acquisition test 5 |
| LinkInvoiceToSourceLines | explicit line link, GRNI → MATCHED, duplicate blocked | Verified (basic) | `biz-amd-int-001-correction` test 3 |
| Journal balance | all entries debit = credit | Verified | acquisition test 6 |
| DEC-INT-ADJ-ACCT-01 known-cost write-off (Dr INVENTORY_LOSS / Cr INVENTORY) | AdjustStock postFinancialWriteOff | Verified | `biz-return-adjust` updated |
| Write-off unknown-cost block | UNKNOWN_COST_ADJUSTMENT_BLOCKED | Code present, **no test** | — |
| DEC-INT-CORR-PHYS-01 gain path (INVENTORY_GAIN) | AdjustStock postFinancialGain | Code present, **no test** | — |
| DEC-INT-EXP-CLEAR-01 / DEC-INT-WIP-SPLIT-01 | AllocateProductionCost | **Not activated.** No approved command posts an EXPENSE journal to act as the source, so the dependency does not pass. Removed from `P28_IMPLEMENTED_COMMANDS`. Handler module kept, unwired. Guard test added. | `biz-amd-int-001-correction` guard test |
| EXPENSE_CLEARING account | seeded in V128, restricted to JT_PRODUCTION_COST | Seeded only | `biz-wip-boundary` updated |
| CorrectPhysicalMovement | reverse + replacement; reason required; double correction → 409 ALREADY_CORRECTED | Verified (happy + 2 blocks) | `biz-amd-int-001-correction` tests 1–2 |
| CorrectPhysicalMovement downstream-consumption / matched-acquisition blocks | code present | **No test** | — |
| C6 overpay / confirmExcessToAdvance | not started | **Open** | — |
| C7 statutory isolation | not started | **Open** | — |
| C8 final report | not started | **Open** | — |

## Defects found and fixed in this pass

1. `proportionalAmount` (acquisition-commands) rounded to 4dp, then parsed with the INR 2dp
   rule. Now rounds to the currency's minor units.
2. Journal reversal (`reverseJournal`, physical-correction-commands) read `NUMERIC(19,4)`
   text (`1000.0000`) and failed the 2dp rule. Now uses `trim_scale()`.

## Test-expectation changes (each intentional, tied to an approved decision)

- `P28_IMPLEMENTED_COMMANDS` 60 → 63 executable (+RecordPurchase, +LinkInvoiceToSourceLines,
  +CorrectPhysicalMovement; AllocateProductionCost not activated). `foundationDefined` 60 → 64
  (AllocateProductionCost remains defined).
- system accounts 15 → 20; biz tables 47 → 52; V106–V128 range.
- ReceiveGoods known-cost: `postsFinancial` false → true, `apJournal` BLOCKED → JT_GRNI_RECEIPT
  (DEC-INT-GRNI-01).
- AdjustStock known-cost write-off: blocked → posts INVENTORY_LOSS (DEC-INT-ADJ-ACCT-01).
  The CYCLE_COUNT non-financial path is still asserted blocked.
- `EXPENSE_CLEARING` not-seeded assertions reversed (DEC-INT-EXP-CLEAR-01).

## Not authorized to be treated as done

- The working tree still has unrelated dirty entries (`.trail`, `docs/qa`, `apk`, `graft`,
  and other untracked docs). They are not part of this work. C6 overpay hunks in
  `settlement-commands.ts`, `risk-facts.ts`, `risk-classification.ts`, and the
  `confirmExcessToAdvance`/`taxTreatment` pick and schema additions are uncommitted and
  unverified.
- Staged-tree verification for `b0e798c5`: `tsc --noEmit` clean; biz suite 237 PASS / 0 FAIL.
- Earlier subagent runs hit usage limits. Their partial edits (acquisition, production-cost and
  correction modules, executor and registry wiring) were found on disk, type-checked, and then
  verified here. They were not produced by a clean delegation run.
