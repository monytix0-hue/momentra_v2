# WP-P2.3 Changed File Inventory

## Runtime (commit set)

- `backend/typescript/src/modules/biz/roles.ts` (new)
- `backend/typescript/src/modules/biz/schemas.ts` (new)
- `backend/typescript/src/modules/biz/membership-authz.ts` (new)
- `backend/typescript/src/modules/biz/company-commands.ts` (new)
- `backend/typescript/src/modules/biz/company-queries.ts` (new)
- `backend/typescript/src/modules/biz/router.ts` (modified)
- `backend/typescript/src/modules/biz/module.ts` (modified)
- `backend/typescript/src/modules/biz/fail-closed.ts` (modified)
- `backend/typescript/src/modules/biz/index.ts` (modified)
- `backend/typescript/tests/biz-module-isolation.test.ts` (modified)
- `backend/typescript/tests/biz-company-workspace.test.ts` (new)

## WP-P2.3-C narrow security corrections

- `backend/typescript/src/platform/observability/sensitive-redaction.ts` (invite path / inviteCode redaction)
- `backend/typescript/src/platform/observability/logging.ts` (prefer route template; redact via redactForLog)
- `backend/typescript/src/platform/errors/errors.ts` (redact invite codes in app_error paths)
- `backend/typescript/src/platform/transaction/run-command.ts` (`persistResult` for redacted idempotent replay)
- `backend/typescript/tests/security-hygiene.test.ts` (invite redaction coverage)

## Evidence

- `docs/business-rebuild/p2/WP_P2_3_*.md`
- `docs/business-rebuild/p2/WP_P2_3_C_*.md`

## Excluded (unrelated dirty tree)

apk/, momentra iOS, `.trail/learnings`, `docs/qa/TRD_FIGMA_FRAME_MAP.md`
