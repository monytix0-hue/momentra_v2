# P1.3A Approved Engineering Decisions

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` (`business-rebuild-p0-complete`)  
**Approved date:** 2026-12-09  
**Approver:** PRODUCT_OWNER  
**Namespace:** `biz` approved as new Business design baseline (integrity-verified at design level)

## Six newly approved

| ID | Approved policy | Product decisions | Release gate |
|---|---|---|---|
| ENG-P13-01 | Perpetual FIFO + explicit cost layers | D-02, D-08, D-09 | — |
| ENG-P13-02 | Explicit allocation weights + versioned templates | D-05, D-06, D-24 | — |
| ENG-P13-03 | Block cross-currency & unreconciled FX differences | D-10 | — |
| ENG-P13-04 | Operational GST snapshots only | D-01, D-25 | Statutory review before production tax claims |
| ENG-P13-05 | Block unsupported transfer registration mismatches | D-08, D-09 | — |
| ENG-P13-07 | Custody/ownership tracking; defer financial settlement | D-02 | — |

## Four previously resolved (reconciled)

| ID | Status |
|---|---|
| ENG-P12-01 | RESOLVED_ENGINEERING — reasonCode under existing ErrorCode |
| ENG-P12-02 | RESOLVED_ENGINEERING — FastSellCheckout orchestration |
| ENG-P12-03 | RESOLVED_WITH_GATED_SEMANTICS — media/funding no invented posting |
| ENG-P13-06 | RESOLVED_ENGINEERING_BRIDGE_ONLY — legacy map; auto-migrate needs separate approval |

**All ten prior engineering decisions are resolved or explicitly deferred per approved policy. Open approval-required count: 0.**

Machine-readable: `registries/engineering-decision-registry.json` and `registries/p13/engineering-decisions.json`.
