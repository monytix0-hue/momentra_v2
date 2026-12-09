# WP-P2.2 Handover (from WP-P2.1)

**Next eligible package:** `WP-P2.2` — Additive database foundation  

## Prerequisites satisfied by WP-P2.1

- Isolated `modules/biz` exists
- `/v1/biz` namespace mounted with fail-closed default
- Legacy `/v1/business/*` quarantine intact
- Feature gate helper available for later command paths

## WP-P2.2 must

- Propose additive `biz` schema migrations only (no V103)
- Keep DDL out of accidental discovery until authorized install
- Not activate finance/inventory posting beyond foundation tables in its own scope
- Continue fail-closed HTTP for unimplemented ops
- Re-run Personal/Group regression on a **non-production** database

## Do not start WP-P2.2 without explicit authorization
