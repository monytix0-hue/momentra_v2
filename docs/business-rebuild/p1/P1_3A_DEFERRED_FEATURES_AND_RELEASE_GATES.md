# P1.3A Deferred Features and Release Gates

## Deferred (explicit)

| Decision | Deferred items |
|---|---|
| ENG-P13-01 | Weighted-average; periodic-only; automatic full-history recosting |
| ENG-P13-02 | Advanced NRV; automatic joint-cost; complex overhead absorption |
| ENG-P13-03 | Automatic FX feeds; advanced revaluation; realized FX difference accounting |
| ENG-P13-04 | Certified GSTR exports; ITC eligibility engine; automated filing |
| ENG-P13-05 | Automatic taxable stock-transfer invoices |
| ENG-P13-07 | Commission calculation; principal settlement; automatic consignment revenue |
| ENG-P13-06 | Automatic legacy record migration (bridge only until separate approval) |

## Release gates

1. **ENG-P13-04 / REL-STAT-01** — Qualified statutory review before any production claim of GST liability, ITC, or GSTR readiness.
2. Production backlog verification remains **HOLD** (P0-C).
3. No V103; legacy `business.*` preserved.
4. Future realized FX difference treatment requires new accounting approval (not invented here).

## Newly discovered questions (NOT auto-approved)

- **ENG-P14-01** (ENGINEERING): Exact monetary rounding scale for allocation residual (last-line vs largest-remainder) — engineering default last-line documented; confirm in P1.4 implementation tests
- **ENG-P14-02** (ENGINEERING_UX): Whether physical release with UNKNOWN_COST requires UI warning-only or hard acknowledge — contract permits release with COGS suppressed
- **REL-STAT-01** (STATUTORY_RELEASE_GATE): Qualified statutory reviewer identity and checklist for India GST production release gate (ENG-P13-04)
