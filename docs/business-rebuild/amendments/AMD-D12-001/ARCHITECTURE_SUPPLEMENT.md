# AMD-D12-001 — Architecture Supplement

**Amendment ID:** AMD-D12-001  
**Architecture version:** momentra-business-v1-architecture  
**Generated:** 2026-12-10T08:06:37Z  
**Status:** DESIGN + IMPLEMENTATION (runtime uncommitted pending checkpoint)

## Original architecture anchor
| Field | Value |
|---|---|
| Freeze commit | `c85b4cda437971cfebe43bf0b93b78fe56e97af2` |
| Freeze tag | `business-v1-architecture-freeze` (preserved; not moved) |
| Manifest raw SHA-256 | `7ae0b8bd25bdd91df1bf31042b4fdeb6dfc5490e886b72cd60b206ef2f30fdf0` |
| Manifest self-checksum | `fc5bc9b62c9df842235fc36633ab5479ddb62524ff23a498c86cc39fec62d5df` |
| P0 baseline | `7063dff8671734c70dfd16009b26a46626e46e36` |
| P2 checkpoint | `8ed198873517f8a6dcb1fc53c767b8b276da2456` / `business-v1-p2-10-complete` |
| Proposal docs | `6132d61688bbebf1530171f62a58b65f82af59ec` |
| Branch | `business-v4-clean` |

## Precedence
This supplement overrides only explicitly identified D-12 contract gaps. All twelve product/engineering decisions in `APPROVED_DECISIONS.md` supersede conflicting proposal recommendations. Unrelated frozen requirements remain authoritative. Original 64 work-package identifiers remain intact; amendment tasks tracked under AMD-D12-001 / WP-P3.1.

## Scope authorized
1. Versioned D-12 architecture supplement (this directory)
2. Additive approval policy DB (V112)
3. Shared typed approval policy evaluation
4. Shared approved-command execution infrastructure
5. Command-specific activation controls
6. Conditional WP-P3.1 journal scaffolding (V113)
7. Acceptance + regression testing

## Scope excluded
WP-P3.2+; financial/inventory posting activation; freeze rewrite; conditions_json evaluation; production workers/schedulers; stage/commit/push/deploy until checkpoint authorization.
