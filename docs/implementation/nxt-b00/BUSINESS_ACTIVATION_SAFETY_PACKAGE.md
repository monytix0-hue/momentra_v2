# BUSINESS_ACTIVATION_SAFETY_PACKAGE

**Phase:** NXT-B00  
**Status:** Plan only — **not** activated

## Production posture (actual)

| Control | Actual |
|---|---|
| `isBizV1RuntimeEnabled()` | **false** by default |
| Opt-in | Env `BIZ_V1_RUNTIME_ENABLED` or `FEATURE_FLAGS.biz_v1_runtime === true` |
| Legacy Business HTTP | `/v1/business/*`, `/v1/companies/*`, `/v1/company/invites/*` → retired unavailable |
| New surface | `/v1/biz/*` mounted but gated |
| Client bootstrap | `businessRuntimeActive` from feature flags — empty UI may show; writes fail closed |
| Global enable | **Forbidden** |

## Protected original outbox

| Metric | Required value |
|---|---|
| PENDING | **498** |
| PROCESSING | **0** |
| id/status/attempt hash | **`40489f42212fcb4e17f5809956b979aa`** |

Constraints (unchanged from NXT-03.2x):

- No historical replay, repair, purge, or acknowledgement  
- No production database access for Business acceptance  
- No unauthorized migrations  
- Disposable isolated Postgres/Redis only (pattern: NXT-03.2d/e isolation + restore)  

## Disposable isolated Business acceptance environment (plan)

1. **Snapshot** original outbox hash before any isolation work.  
2. **Stand up** disposable Postgres + Redis volumes (never point workers at production).  
3. **Apply** only already-approved FRDS migrations on the disposable DB.  
4. **Enable** `BIZ_V1_RUNTIME_ENABLED=true` **only** in the disposable API process env.  
5. **Run** Business acceptance against disposable API base URL from APK_NXT / Momentra_next debug builds.  
6. **Stop** workers; tear down disposable volumes.  
7. **Restore** original DB binding; reconfirm `498|0|40489f42212fcb4e17f5809956b979aa`.  

## Governance

- Do not bypass membership authz, ownership checks, or approval policies  
- Feature gate ≠ authorization  
- Incomplete capabilities must not execute success paths  
- Idempotency keys required on mutating `/v1/biz` routes  

## NXT-B00 declaration

Business production runtime remains **fail-closed**. This package does **not** enable Business.
