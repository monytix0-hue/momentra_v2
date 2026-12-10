# WP-P2.4 Authorization Architecture Implementation Report

**Entry:** PASS — WP-P2.3 checkpoint `d3c54a656df9b26d385ae98c5ba3727ddd8be405` / tag `business-v1-p2-3-complete`

**Central policy:** AUTHZ-EVAL-01 (`AUTHZ_POLICY_VERSION=1.0.0-p16`)

**Runtime module:** `backend/typescript/src/modules/biz/authz/*` + AssignRole in `company-commands.ts`

**Identity:** Server Firebase/dev auth → `RequestContext.userId`; client role/permission/actor claims rejected.

**Deny by default:** Unknown permissions, missing membership, cross-company mismatch, emergency perms, stale policy version.

**Architecture deviations:** 0

**WP-P2.4-C hardening:** DB-backed authz freshness tokens; last-Owner uses locked membership counts only; invite redeem normalizes canonical role + invalidates cache; multi-instance + concurrent Owner demotion tests; full 50-suite Personal/Group regression reconciliation.
