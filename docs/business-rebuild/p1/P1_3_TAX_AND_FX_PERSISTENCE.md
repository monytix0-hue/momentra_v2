# P1.3 Tax and FX Persistence

## Tax (D-01, D-25)

- Config: `tax_jurisdiction`, `tax_registration`, `tax_classification` (effective-dated)
- Posted: immutable `tax_snapshot` with `completeness_status` and components
- India GST first adapter (`adapter_code=IN_GST`) without hardcoding global schema to India
- Historical snapshots unchanged when rates change
- Settlement/stock/plan commands do **not** independently post GST
- Unsupported statutory scenarios fail closed
- **No statutory filing/ITC readiness claims** until ENG-P13-04 approved

## FX (D-10)

- Company `base_currency_code`
- Immutable `fx_snapshot` (rate, direction, effective_at, source)
- Required when transaction currency ≠ base
- Cross-currency settlement **disabled** until ENG-P13-03 approved
- No invented realized/unrealized FX difference postings

> **P1.3A:** ENG-P13-03/04 APPROVED — Block cross-currency & unreconciled FX base differences; operational GST snapshots only; statutory review remains release gate.
