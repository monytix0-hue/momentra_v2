# WP-P2.8 Changed File Inventory

**Branch:** `business-v4-clean`  
**Base checkpoint:** `business-v1-p2-7-complete` @ `7439df049a37485d8e11691a34466724d2abb649`  
**Status:** uncommitted implement-only working tree (no push/deploy)

## Added
| Path | Role |
|---|---|
| `frds/migrations/business/V111__biz_approval_foundation.sql` | approval_threshold_rule + approval_request |
| `backend/typescript/src/modules/biz/approval-policy.ts` | D-12 evaluation + gate |
| `backend/typescript/src/modules/biz/approval-commands.ts` | 5 lifecycle commands |
| `backend/typescript/src/modules/biz/approval-queries.ts` | policy/queue/get projections |
| `backend/typescript/tests/biz-approval-foundation.test.ts` | acceptance harness |
| `docs/business-rebuild/p2/WP_P2_8_*.md` | evidence pack |

## Modified (P2.8 scope)
| Path | Role |
|---|---|
| `frds/manifest/MIGRATION_ORDER.txt` | V111 before V103 |
| `backend/typescript/src/modules/biz/schemas.ts` | configure/submit/decide/withdraw schemas |
| `backend/typescript/src/modules/biz/command-registry.ts` | P28 registration + deferred engines |
| `backend/typescript/src/modules/biz/command-executor.ts` | dispatch + policy gate |
| `backend/typescript/src/modules/biz/router.ts` | approval query routes + foundation |
| `backend/typescript/src/modules/biz/module.ts` | WP-P2.8 / APPROVAL_READY |
| `backend/typescript/src/modules/biz/index.ts` | exports |
| `backend/typescript/tests/biz-command-infrastructure.test.ts` | P28 expectations |
| `backend/typescript/tests/biz-module-isolation.test.ts` | V111 + routes |
| `backend/typescript/tests/biz-moment-lifecycle.test.ts` | command count 29 |
| `backend/typescript/tests/biz-master-data.test.ts` | foundation WP-P2.8 |

## Explicitly untouched
- Frozen architecture manifests / registries (read-only)
- Finance / inventory / industry modules
- Client UI (iOS/Android) — other dirty tree files are **out of this package**
- Workers, OpenAPI codegen, production deploy config
