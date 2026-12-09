# P1.6 Security Architecture

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Principles

- **Company workspace** is the primary authorization boundary.
- **Deny-by-default** for every Business command, query, metric, widget, and export.
- **Firebase authentication only** — no second Business identity system; server derives actor identity.
- **Never trust client role or grant claims** — effective permissions computed server-side.
- **Frontend visibility ≠ security** (`hideBalances`, UI gating); **PIN/biometric** is device-local only.
- **No AI** in authorization decisions — deterministic policy evaluation (`AUTHZ-EVAL-01`).

## Runtime anchors (existing)

| Concern | Symbol |
|---|---|
| Token verify | `backend/typescript/src/platform/auth/index.ts::verifyFirebaseToken(checkRevoked=true)` |
| API auth | `backend/typescript/src/api/middleware/auth.ts::authMiddleware` |
| Admin | `backend/typescript/src/api/middleware/admin-auth.ts::adminAuthMiddleware(X-Admin-Key)` |
| Commands | `backend/typescript/src/platform/transaction/run-command.ts` |
| App lock | `momentra/momentra/Account/AppLockGateView.swift (PIN/biometric — device-local only)` |

## Registry coverage

| Artifact | Count |
|---|---|
| roleTemplates | 11 |
| canonicalPermissions | 48 |
| rolePermissionMappings | 11 |
| authorizationPolicies | 1 |
| persistentCommands | 130 |
| uiOnlyCommands | 1 |
| commandPermissionMappings | 131 |
| apiOperations | 65 |
| apiBizOperations | 64 |
| queryPermissionMappings | 99 |
| metricPermissionMappings | 154 |
| widgetPermissionMappings | 99 |
| drilldownPermissionMappings | 211 |
| attentionPermissionMappings | 24 |
| memoryPermissionMappings | 15 |
| aiPermissionMappings | 5 |
| domainEvents | 121 |
| jobSecurityEntries | 20 |
| securityAcceptanceContracts | 78 |
| mandatoryAcceptanceContracts | 58 |

## Evaluation outputs

Allow · Deny · ApprovalRequired · field visibility · user-safe reason · internal audit reason.

See `authorization-policy-registry.json` for precedence (restricted Moments, location scope, D-12 approvals).
