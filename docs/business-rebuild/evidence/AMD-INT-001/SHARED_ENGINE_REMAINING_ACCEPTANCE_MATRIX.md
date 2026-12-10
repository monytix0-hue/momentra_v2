# SHARED_ENGINE_REMAINING_ACCEPTANCE_MATRIX

**Review:** AMD-INT-001  
**HEAD:** `70d67a46`  
**Integrity checkpoint:** `018206a5`  
**Method:** Reconcile mandatory acceptance against executable assertions. **224 Business tests ≠ mandatory coverage.**

## Baseline integrity (verified this review)

| Metric | Expected | Observed |
|--------|----------|----------|
| Executable commands | 60 | 60 |
| Persistent target | 133 | 133 |
| biz tables | 47 | 47 |
| Latest migration | V127 | V127 |
| System accounts | 15 | 15 (no EXPENSE_CLEARING / GRNI / LOSS / GAIN) |
| Business tests | 224 | 224 PASS / 0 FAIL (`--test-force-exit`) |
| Events REG / EXT / SEC | 39 / 20 / 1 | 39 / 20 / 1 |

## Ancestry: `70d67a46` vs integrity `018206a5`

`70d67a46` = `018206a5` + one **docs-only** commit (`docs(business): pin AMD-INV-001 integrity report SHA`). Runtime, schema, and registries match the integrity checkpoint. Historical tags preserved (including peeled freeze `c85b4cda`).

## Architecture / amendment checksum verification

| Artifact | Result |
|----------|--------|
| Original freeze commit pin (`c85b4cda…`) across AMD manifests | MATCH |
| Original freeze `originalManifestSelfChecksumSha256` (`fc5bc9b6…`) | MATCH across D12/FIN-001/FIN-002/INV-001 |
| AMD-D12-001 file checksums (28) | **PASS 28/28** |
| AMD-FIN-002 file checksums (13) | **PASS 13/13** |
| AMD-INV-001 file checksums (33) | **PASS 33/33** |
| AMD-FIN-001 file checksums (21) | **20 PASS / 1 MISMATCH** — `PROPOSAL.md` only |

**FIN-001 mismatch cause:** commit `6ce24faf` prepended `Status: SUPERSEDED BY APPROVED IMPLEMENTATION` without refreshing `SUPPLEMENT_MANIFEST.json`. Approved decisions / EXIT_GATE remain authoritative; treat as **docs hygiene** for C1 (refresh manifest or restore proposal body + separate STATUS note). Does **not** reopen AMD-FIN-001 decisions.

## Freeze mandatory corpus (not a substitute for WP closure)

| Corpus | Count | Execution status at freeze |
|--------|------:|------------------------------|
| Historical canonical ATCs | 648 | NOT_EXECUTED (design freeze) |
| Expanded unique | 708 | NOT_EXECUTED |
| Mandatory P16A slice | 64 | NOT_EXECUTED |

Checkpoint-scoped AMD acceptance may claim PASS only with executable assertions. Full WP-P3.8 / WP-P4.9 **not** complete.

## Exact remaining mandatory gaps (product / authority / implementation)

From `INV-GATE/FINAL_CONSOLIDATED_REPORT.md` AC–AF + FIN-H matrix + unresolved contracts:

| ID / theme | Class | Status | Evidence |
|------------|-------|--------|----------|
| FIN-H risk facts ACC-INV-001-FIN-H-RISK-01..03 | Hardening | PASS | `FIN-H-GATE/ACCEPTANCE_MATRIX.md` + `biz-finance-risk-facts.test.ts` |
| FIN-H approved execution ACC-INV-001-FIN-H-EXEC-01..03 | Hardening | PASS | domain handler tests |
| FIN-H gate ACC-INV-001-FIN-H-GATE-01 | Hardening | PASS | `command-executor.ts` |
| Opening/settlement/FX/tax/correction full frozen matrices | Mandatory P3.2–P3.7 | NOT_EXECUTED / scoped prior | FIN-H matrix row |
| DEC-FIN-OVERPAY-01 combined settle+advance | Approved decision; incomplete runtime/ATCs/tax/correction | BLOCKED (impl/acceptance) | `COMBINED_OVERPAY_EVIDENCE_INCOMPLETE` |
| EXPENSE_CLEARING lifecycle | Missing product authority + D-05 reconcile | BLOCKED | UNRESOLVED; 0 account |
| GRNI / purchase recognition timing | Missing product authority | BLOCKED | INV-GATE; fail-closed |
| AdjustStock financial write-off mapping | Missing product authority | BLOCKED | `BLOCKED_NO_WRITEOFF_ACCOUNT_MAPPING` |
| CorrectPhysicalMovement | Frozen command; not executable | NOT_EXECUTED | not in 60 executable |
| REL-STAT-01 statutory | Missing statutory authority | OPEN / BLOCKED for claims | nine gates |
| Full WP-P3.8 mandatory closure | Integrity | BLOCKED | F-P38 + INV-GATE |
| Full WP-P4.9 mandatory closure | Integrity | BLOCKED | INV-GATE |
| P7 production workflows | Industry | DEFERRED | WIP boundary checkpoint |

### FIN-H scoped matrix tally (exact rows)

| PASS | FAIL | BLOCKED | DEFERRED | NOT_EXECUTED |
|-----:|-----:|--------:|---------:|-------------:|
| 7 | 0 | 2 | 0 | 1 (+ “scoped prior” for full frozen matrices) |

## Per work package (exit-gate reconciliation)

| WP | Exit / checkpoint | Mandatory closure | Dominant remaining |
|----|-------------------|-------------------|--------------------|
| P3.1 | Prior finance checkpoints | Scoped PASS; residual ATCs NOT_EXECUTED | Opening/FX edge ATCs |
| P3.2 | F-P32 scoped | Incomplete | GRNI match lifecycle |
| P3.3 | F-P33 scoped | Incomplete | Combined settlement+advance |
| P3.4 | F-P34/35 | Incomplete | GST advance; recoverability (STAT) |
| P3.5 | F-P36 | Scoped | Unsupported intl tax |
| P3.6 | F-P37 | Scoped | Correction breadth; overpay reverse |
| P3.7 | FIN-H | Scoped PASS WITH GAPS | Stale-approval residual ATCs |
| P3.8 | F-P38 OPEN | **Not complete** | Overpay, GRNI, STAT, integrity |
| P4.1–P4.2 | INV-B scoped | Scoped | CorrectPhysicalMovement |
| P4.3 | INV-C scoped | Scoped | Unknown-cost surplus |
| P4.4 | INV-D scoped | Scoped | Correction × reservation |
| P4.5 | INV-E scoped | Scoped | Industry sale sources |
| P4.6 | INV-F scoped | Incomplete | GRNI acquisition journals |
| P4.7 | INV-G scoped | Incomplete | Registration-sensitive STAT |
| P4.8 | INV-H scoped | Incomplete | Write-off / LOSS-GAIN |
| P4.9 | INV-GATE scoped | **Not complete** | Engine closure |

**FAIL count across mandatory shared-engine claims:** 0 (gaps are BLOCKED / NOT_EXECUTED / DEFERRED, not failing assertions).

## Executable commands with incomplete mandatory acceptance

| Command / path | Incomplete reason |
|----------------|-------------------|
| RecordSupplierInvoice / RecordCustomerInvoice | GRNI / IBR ATCs |
| RecordGoodsReceipt / RecordDispatch | Acquisition journals blocked |
| Settle* / ApplyAdvance* | Overpay impl+ATCs+tax+correction |
| AdjustStock | Write-off journal ATCs blocked |
| TransferStock / CompleteTransfer | Registration-sensitive STAT ATCs |
| Finance correction paths | Combined / inventory-linked correction |
| Approve* / executeApproved* | Residual freeze ATCs beyond FIN-H scope |
| CorrectPhysicalMovement | Not executable; all ATCs NOT_EXECUTED |

## Eligible remediation

See `SHARED_ENGINE_CLOSURE_BATCH_PLAN.md` batches **C1–C8**. Decisions: `FINAL_PRODUCT_DECISIONS_REQUIRED.md`.
