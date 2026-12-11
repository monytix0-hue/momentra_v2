# C1 Command Classification Ledger

**HEAD at C0:** `31985d14` (`business-v1-amd-int-001-architecture`)  
**Method:** Runtime handler inspection + FIN-H / INV gate evidence. Categories are reporting only.

## Shared infrastructure (VERIFIED_ACTIVE for base paths)

| Command | Class | Notes |
|---------|-------|-------|
| CreateCompany / membership / Moment create | VERIFIED_ACTIVE | P2 foundation |
| Journal foundation helpers | INFRASTRUCTURE_ONLY | No public write API |
| Enable financial accounts | VERIFIED_ACTIVE | |
| RecordOpeningCash/Bank/Receivable/Payable | VERIFIED_ACTIVE | AMD-FIN-001 |
| CollectMoney / PaySomeone (exact ≤ outstanding) | ACTIVE_REQUIRES_REMEDIATION | Overpay path blocked |
| RecordCustomer/SupplierAdvance | VERIFIED_ACTIVE | Tax paths fail-closed |
| AllocateAdvance (non-excess) | ACTIVE_REQUIRES_REMEDIATION | confirmExcess blocked |
| CaptureFxSnapshot | VERIFIED_ACTIVE | Difference blocked |
| Tax evidence commands | ACTIVE_REQUIRES_REMEDIATION | REL-STAT-01 |
| Finance corrections (scoped) | ACTIVE_REQUIRES_REMEDIATION | Combined reverse incomplete |
| Product/Location/UOM masters | VERIFIED_ACTIVE | |
| RecordOpeningStock | VERIFIED_ACTIVE | Known/unknown paths |
| ReserveStock / ReleaseReservation | VERIFIED_ACTIVE | |
| Orders/quotations | VERIFIED_ACTIVE | |
| ReceiveGoods | ACTIVE_REQUIRES_REMEDIATION | GRNI blocked → C2 |
| DispatchGoods / CompleteHandover | VERIFIED_ACTIVE | JT_COGS_FIFO known-cost |
| Transfer lifecycle | ACTIVE_REQUIRES_REMEDIATION | STAT registration |
| ReturnGoods | VERIFIED_ACTIVE | qty path |
| AdjustStock (qty) | ACTIVE_REQUIRES_REMEDIATION | Financial write-off blocked → C3 |

## Not implemented / blocked

| Command | Class | Gate |
|---------|-------|------|
| RecordPurchase / LinkInvoiceToSourceLines | NOT_IMPLEMENTED | C2 |
| AllocateProductionCost | NOT_IMPLEMENTED | C4 |
| CorrectPhysicalMovement | NOT_IMPLEMENTED | C5 |
| Combined overpay Collect/Pay | BLOCKED_AUTHORITY resolved; BLOCKED_DEPENDENCY runtime | C6 |
| Statutory GST auto paths | BLOCKED_STATUTORY | C7 / REL-STAT-01 |

## Critical shared defects requiring fail-closed until repaired

None newly discovered beyond documented path blockers. Shared authz/approval/idempotency/atomicity for active paths remain as FIN-H scoped PASS. Dependent accounting expansion (C2+) proceeds with path-specific fail-closed preserved where incomplete.
