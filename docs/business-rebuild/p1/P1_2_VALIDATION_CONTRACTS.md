# P1.2 Validation Contracts

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**Machine-readable:** `registries/validation-registry.json`  
**Rule count:** 37

## Groups

1. **Identity and scope** — UUID, company membership, Moment access, location, capability, permission
2. **Financial** — positive amounts, currency precision, tax recon, settlement mode, allocation limits, named party, due dates
3. **Inventory** — product/location, UOM, ownership/custody, available stock (D-09), reservation, source-line remaining
4. **Tax and FX** — applicability, jurisdiction, incompleteness (D-01), credit snapshots, FX snapshot (D-10), cross-currency reject
5. **Manufacturing** — recipe, QC, pack, job ownership (D-06), billable qty, overhead (D-05), overcommit warn vs execute (D-24)
6. **Marketing** — type gates, creative eligibility, result periods, observational attribution
7. **Retail / Connected** — no order creation, split tender, deferred handover, same-company CM (D-08)

Each rule lists `appliesToCommands` in JSON. Blocking validations raise mapped `ErrorCode` plus `details.reasonCode`; non-blocking issues use warning codes.
