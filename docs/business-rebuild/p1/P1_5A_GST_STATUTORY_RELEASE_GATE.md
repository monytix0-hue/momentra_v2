# P1.5A GST Statutory Release Gate

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Decision:** REL-STAT-01  
**Status:** POLICY APPROVED — STATUTORY RELEASE GATE OPEN  
**Approval evidence:** Product owner explicitly approved engineering decision dispositions (P1.5A authorization)

## Permitted (operational)

- Recorded GST classifications; tax-inclusive/exclusive amounts
- Recorded CGST / SGST / IGST components; registration references; tax-rate snapshots
- Tax classification completeness; operational tax summaries; authorized source drilldowns

## Prohibited until statutory review

- Certified GST compliance; GSTR filing readiness; automated statutory filing
- Verified ITC eligibility; legally validated tax liability; certified tax invoice compliance
- Automatic statutory stock-transfer tax treatment

Do **not** infer ITC eligibility from recorded input tax. Do **not** infer statutory liability solely from operational totals.

## Release checklist (review requirements — not implemented claims)

Qualified statutory review · place-of-supply · registration handling · tax rounding · tax invoice · credit/debit notes · returns/corrections · ITC restrictions · inter-registration stock transfers · filing/reporting obligations.

## Preserved related gates

- **ENG-P13-05:** unsupported registration mismatches fail closed
- **D-25:** India-first extensible international tax architecture
- Production backlog verification remains **HOLD**

Registry: `registries/p15a/release-gate-registry.json`
