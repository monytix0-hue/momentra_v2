# TRADING_GST_CONTRACT_REPORT

**Date:** 2026-12-18

## Binding rules preserved

| Workflow | GST / tax UI | Backend |
|---|---|---|
| RecordSale | Allowed (treatment + amount) | `taxTreatment` + `taxAmount` when TAX_INCLUDED/TAX_EXTRA |
| RecordPurchase | Allowed | Existing acquisition tax treatment |
| Customer / Supplier order | Allowed (estimate) | Prior order schemas |
| Collect money | **Forbidden** | No tax fields |
| Pay someone | **Forbidden** | No tax fields |
| RecordExpense | **Forbidden** | Schema has **no** GST rate fields |
| Update / Move stock | **Forbidden** | Physical only |
| Return goods | Source-linked lineage | No independent rate invention |

## Rounding / FX

- Authoritative money decimals via backend `parseMoneyDecimal`
- Cross-currency sale blocked (`CROSS_CURRENCY_SETTLEMENT_BLOCKED`)
- No unauthorized client FX conversion

## Pulse GST widget

Rendered only when tax capability present; values stay unavailable until projection API mounts. Indicative disclaimer when shown empty.
