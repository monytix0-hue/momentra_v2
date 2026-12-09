# P1.5A Registry Reconciliation Report

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.5A design-only — no runtime API, workers, migrations, or OpenAPI merge.

| Artifact | Action |
|---|---|
| `registries/p15/open-engineering-decisions.json` | Updated — approved dispositions, superseded interim |
| `registries/warning-registry.json` | Added `UNKNOWN_COST_ACK_REQUIRED` (blocking) |
| `registries/error-registry.json` | Added `ACKNOWLEDGEMENT_REQUIRED` |
| `registries/p15/metric-completeness-registry.json` | ENG-P15-03 lock notes |
| `registries/p15/intelligence-acceptance-registry.json` | ATC engineering notes |
| `registries/p15a/*` | New canonical P1.5A registries (11 JSON) |
| `generate_p15.py` | Open eng section locked — rerun safe |
| P1.6 security registries | Consume locked `p15/open-engineering-decisions.json` on regen |

Integrity failures: **0**.
