# Risk Classifier Contract — amd-inv-001.risk.v1

## Version

`amd-inv-001.risk.v1` — Inventory classifiers. Finance continues on `amd-fin-002.risk.v1` (classes unaltered).

## Operation classes (subject to exact command-name reconciliation)

| Operation | Risk |
|---|---|
| Eligible RecordOpeningStock | MEDIUM |
| Eligible ReserveStock | LOW |
| Eligible ReleaseReservation | LOW |
| Eligible ReceiveGoods against valid source | MEDIUM |
| Eligible DispatchGoods | MEDIUM |
| Eligible CompleteHandover | MEDIUM |
| Eligible AdjustStock | HIGH |
| Eligible RequestStockTransfer | MEDIUM |
| Eligible SetStockOwnershipTag (or frozen equivalent) | HIGH |
| Eligible unknown-cost affected execution | HIGH |
| Eligible source-linked inventory reversal | HIGH |
| Missing authoritative evidence | UNAVAILABLE |

## Predicate requirements

Exact command identity; operation; server-resolved facts; eligibility predicate; approved class; rule version; reason code; evidence source + version; deterministic precedence; missing-evidence → UNAVAILABLE.

## Forbidden

Arbitrary monetary/quantity thresholds; client-authoritative classification; AI scoring; fallback LOW/MEDIUM; classifying invalid ops as merely HIGH; using unknown-cost HIGH to replace acknowledgement; ApproveStockRequest as unrestricted transfer execution.

## Finance hardening note

`classifyCommandRisk` must not run without authoritative facts for opening cash/bank/AR/AP, collections, payments, advances, tax profile, incomplete-tax resolution, FX snapshot, finance-only corrections.