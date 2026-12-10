# Approval Activation Matrix (supplement)

## Shared rules

Reuse AMD-D12-001 evaluator. Independent approver required where D-12 matches. Bind entire immutable payload. Revalidate at execution.

## Finance (amd-fin-002.risk.v1)

Opening cash/bank/AR/AP; CollectMoney; PaySomeone; advances; incomplete-tax resolution; FX capture; finance corrections — require authoritative facts before classification. Combined settle+advance: highest component risk; any matching approval wins.

## Inventory (amd-inv-001.risk.v1)

| Command family | Typical class | Approval notes |
|---|---|---|
| RecordOpeningStock | MEDIUM | Independent when D-12 matches; valued path also needs journal readiness |
| ReserveStock / ReleaseReservation | LOW | Integrity before class |
| ReceiveGoods / DispatchGoods / CompleteHandover | MEDIUM | Source + cost/tax/FX evidence |
| AdjustStock / ownership tag / unknown-cost / reversal | HIGH | No integrity override |
| RequestStockTransfer | MEDIUM | ApproveStockRequest ≠ unrestricted mutation |
| Missing facts | UNAVAILABLE | Do not fallback |

## Explicit non-activation

FastSellCheckout; industry sale/purchase classifiers; production workflow approvals — require separate authorized contracts.