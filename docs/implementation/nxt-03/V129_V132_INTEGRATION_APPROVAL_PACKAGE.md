# V129_V132_INTEGRATION_APPROVAL_PACKAGE

**Status:** Approval required. Native NXT-03 continued without merging PMA and without editing backend or migration files.

## Exact gap on this tree
- `frds/manifest/MIGRATION_ORDER.txt` on HEAD ends at **V128**. `rg V129` on that file: no match.
- Migration SQL files V129–V132 are **absent** from HEAD `frds/migrations/`.
- PMA tip historically `692a7f75`. See `docs/implementation/nxt-00.1/PERSONAL_BACKEND_DEPENDENCY_AUDIT.md` and `V129_V132_INTEGRATION_PLAN.md`.

## Disposable instance vs HEAD sources
The disposable DB `momentra_wp_p21_test` ledger **already lists** V129–V132 applied at 2026-12-15. Schema therefore has `core.user_profile.birth_year`, `personal.bill`, goal target columns, and `analytics.attention_capture.duration_minutes`. HEAD API still returns **404** for `/v1/personal/budgets` and `/v1/personal/bills` because those routes/services are not mounted on current HEAD. Schema presence on one disposable instance is not integration approval.

## Affected endpoints / features
| Feature | Migration | HEAD native behaviour |
|---|---|---|
| Account profile birth year / location | V129 | `/v1/me` 200 on disposable; production bootstrap still depends on approved schema |
| Personal bills / budgets / goal targets | V130 | 404; UI gated |
| Movement metrics / observation void extras | V131 | observations POST exist; PMA extras not integrated |
| Attention duration minutes | V132 | duration chips not claimed complete |

## PMA commit dependencies (do not merge wholesale)
R01–R03 / ME00–ME02c → FC01 → P01 → P02 → P03 (+V130) → P04 (+V131) → PMA01 (+V132). V129 lands in the foundation line.

## Minimum coherent integration scope
1. Approved worktree, not dirty main.
2. Copy V129–V132 SQL + append `MIGRATION_ORDER.txt` after V128.
3. Apply **only** on disposable DB; never production.
4. Align `backend/api` account/bootstrap and Personal money routes with the approved tip; keep `backend/typescript` vs `backend/api` layout explicit.
5. Keep `BIZ_V1_RUNTIME` off.

## Potential Business conflicts
PMA range does not enable Business runtime. Cherry-picks onto dirty main can collide with `backend/typescript` vs `backend/api` path mapping and unrelated `apk/` deletions. Business remains fail-closed (device panel + HTTP 501).

## Test requirements before claiming money-complete
- Migrator on disposable; ledger includes V129–V132
- `/v1/me` 200
- budgets/bills routes 200 with empty/gated payloads
- R03 isolation tests still 501
- Native account→expense E2E honouring selected account
- Activity projection refresh after expense
- No V103, no production DB

## Native continuation
All unaffected Personal screens remain implemented and gated where HEAD routes are missing. This package is the requested approval artefact. No backend files were modified in NXT-03.
