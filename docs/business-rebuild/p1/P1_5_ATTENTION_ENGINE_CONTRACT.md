# P1.5 Attention Engine Contract

Deterministic attention registry — no opaque AI business-health score.

## Rules (24)

| ruleId | title | severity | sourceMetrics | drilldown |
|---|---|---|---|---|
| ATTN-OVERDUE-AR | Overdue collection | high | FIN-OVERDUE-AR | DRILL-METRIC-FIN-OVERDUE-AR |
| ATTN-OVERDUE-AP | Overdue payment | high | FIN-OVERDUE-AP | DRILL-METRIC-FIN-OVERDUE-AP |
| ATTN-LOW-STOCK | Low stock | medium | INV-LOW-STOCK | DRILL-METRIC-INV-LOW-STOCK |
| ATTN-OOS | Out of stock | high | INV-OUT-OF-STOCK | DRILL-METRIC-INV-OUT-OF-STOCK |
| ATTN-PENDING-HANDOVER | Pending handover | medium | INV-PENDING-HANDOVER,RTL-PENDING-HANDOVER | DRILL-METRIC-INV-PENDING-HANDOVER |
| ATTN-PENDING-DISPATCH | Pending dispatch | medium | INV-PENDING-DISPATCH | DRILL-METRIC-INV-PENDING-DISPATCH |
| ATTN-PENDING-RECEIPT | Pending receipt | medium | INV-PENDING-RECEIPT | DRILL-METRIC-INV-PENDING-RECEIPT |
| ATTN-TRANSFER-DELAY | Transfer delay | medium | CM-TRANSFER-PROG | DRILL-METRIC-CM-TRANSFER-PROG |
| ATTN-MAT-SHORT | Material shortage | medium | MFG-MAT-SHORT | DRILL-METRIC-MFG-MAT-SHORT |
| ATTN-PROD-DELAY | Production delay | medium | MFG-DELAYED-BATCHES | DRILL-METRIC-MFG-DELAYED-BATCHES |
| ATTN-PROD-OVERCOMMIT | Production overcommit | medium | MFG-PROD-COMPLETION | DRILL-METRIC-MFG-PROD-COMPLETION |
| ATTN-QC-HOLD | QC hold | medium | MFG-QC-HOLD | DRILL-METRIC-MFG-QC-HOLD |
| ATTN-REWORK | Rework pending | medium | MFG-REWORK | DRILL-METRIC-MFG-REWORK |
| ATTN-JW-DELAY | Job-work delay | medium | MFG-JW-DELAY | DRILL-METRIC-MFG-JW-DELAY |
| ATTN-CAMP-DELAY | Campaign activity delay | medium | MKT-DELAYED-ACT | DRILL-METRIC-MKT-DELAYED-ACT |
| ATTN-CREATIVE-APPROVAL | Creative approval pending | medium | MKT-CREATIVE-APPROVAL | DRILL-METRIC-MKT-CREATIVE-APPROVAL |
| ATTN-APPROVAL | Approval request pending | medium | SHARED-APPROVAL-PENDING | DRILL-METRIC-SHARED-APPROVAL-PENDING |
| ATTN-BUDGET | Budget threshold | medium | MKT-BUDGET-UTIL,FIN-BUDGET-UTIL | DRILL-METRIC-MKT-BUDGET-UTIL |
| ATTN-TARGET-RISK | Target risk | medium | FIN-TARGET-PROGRESS,MKT-TARGET-PROGRESS | DRILL-METRIC-FIN-TARGET-PROGRESS |
| ATTN-INCOMPLETE-COST | Incomplete cost | medium | MFG-COST-COMPLETE,FIN-COGS | DRILL-METRIC-MFG-COST-COMPLETE |
| ATTN-INCOMPLETE-TAX | Incomplete tax | medium | FIN-TAX-INCOMPLETE | DRILL-METRIC-FIN-TAX-INCOMPLETE |
| ATTN-FX-MISSING | Missing FX snapshot | medium | SHARED-FX-MISSING | DRILL-METRIC-SHARED-FX-MISSING |
| ATTN-FX-UNSUPPORTED | Unsupported FX settlement | medium | SHARED-FX-UNSUPPORTED | DRILL-METRIC-SHARED-FX-UNSUPPORTED |
| ATTN-UNSUPPORTED-RECON | Unsupported reconciliation | medium | SHARED-FX-UNSUPPORTED | DRILL-METRIC-SHARED-FX-UNSUPPORTED |

## Actions

| ruleId | action | permission |
|---|---|---|
| ATTN-OVERDUE-AR | None |  |
| ATTN-OVERDUE-AP | None |  |
| ATTN-LOW-STOCK | None |  |
| ATTN-OOS | None |  |
| ATTN-PENDING-HANDOVER | None |  |
| ATTN-PENDING-DISPATCH | None |  |
| ATTN-PENDING-RECEIPT | None |  |
| ATTN-TRANSFER-DELAY | None |  |
| ATTN-MAT-SHORT | None |  |
| ATTN-PROD-DELAY | None |  |
| ATTN-PROD-OVERCOMMIT | None |  |
| ATTN-QC-HOLD | None |  |
| ATTN-REWORK | None |  |
| ATTN-JW-DELAY | None |  |
| ATTN-CAMP-DELAY | None |  |
| ATTN-CREATIVE-APPROVAL | None |  |
| ATTN-APPROVAL | None |  |
| ATTN-BUDGET | None |  |
| ATTN-TARGET-RISK | None |  |
| ATTN-INCOMPLETE-COST | None |  |
| ATTN-INCOMPLETE-TAX | None |  |
| ATTN-FX-MISSING | None |  |
| ATTN-FX-UNSUPPORTED | None |  |
| ATTN-UNSUPPORTED-RECON | None |  |

## Prioritization inputs

Severity → due date → overdue duration → authorized financial exposure → operational impact → source dependency → user responsibility → actionability.

Missing data is **not** a negative business outcome. Distinguish actionable alerts from informational insights. Notification failure must not remove attention (`INT-P15-ATC-044`).
