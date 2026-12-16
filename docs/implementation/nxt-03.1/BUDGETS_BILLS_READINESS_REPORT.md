# BUDGETS_BILLS_READINESS_REPORT

**Workstream verdict: NOT READY**

Budgets and bills remain gated. Unsupported operations are not presented as working.

## Probe

Disposable API `127.0.0.1:3000`, header `X-Dev-Firebase-Uid: nxt03-personal-a`:

| Route | Result |
|---|---|
| `GET /v1/personal/budgets` | **404** Express `Cannot GET /v1/personal/budgets` |
| `GET /v1/personal/bills` | **404** Express `Cannot GET /v1/personal/bills` |
| `GET /v1/business` | 501 `BUSINESS_UNAVAILABLE` |
| `GET /v1/biz` | 501 `BIZ_RUNTIME_INACTIVE` (earlier headers evidence) |

The 404 body is the Express unmatched-route HTML, not an application `FEATURE_DISABLED` JSON error. These routes are **missing / unregistered** on HEAD `backend/api/src/api/v1/router.ts`. `rg budgets|bills` on that router: no match. HEAD `backend/api/src/modules/finance/` has no `personal-budget.ts` or `personal-bill.ts`.

They are not version-gated behind `/api/v1` vs `/v1` on this disposable process: `/v1/personal/activity` and `/v1/personal/expenses` are mounted on the same router.

## Native clients

Native Personal keeps Pay bill / budgets fail-closed:

- `PersonalHost.kt`: Pay bill copy states HEAD has no `/v1/personal/bills`.
- `PersonalOverlays.kt`: Save stays fail-closed while bills and budgets return 404.

Native is calling the expected Personal paths. The 404 is not an incorrect native URL on this HEAD API.

## Schema vs routes

Disposable ledger already applied V130 at `2026-12-15 14:14:20+00`. `personal.bill` exists with `financial_account_id`, due/status/payment columns. Schema presence did not mount the HTTP routes.

PMA worktree `native-rebuild-on-pma01` mounts:

- `GET/POST /personal/budgets`, `GET /personal/budgets/:budgetId`
- `GET/POST/PATCH /personal/bills`, `GET /personal/bills/:billId`, `POST .../mark-paid`

with `personal-budget` / `personal-bill` services.

## Prototype compositions

HTML MyMoney / Pay bill / budget compositions stay on the native sheets. Pay bill remains a gated prototype action. Do not show a successful bill pay or budget save against HEAD.

## Dependencies for a later approval

1. Copy approved PMA (or equivalent) `personal-budget` and `personal-bill` modules onto `backend/api`, not a whole-tree copy.
2. Register the routes on HEAD `backend/api` router.
3. Confirm V130 tables on the target disposable DB (already present here).
4. Tests: GET empty 200, POST idempotent create, mark-paid honours `financial_account_id`, Business routes stay 501.
5. Native ungate only after those routes return real payloads.

V129–V132 alone do not make budgets/bills ready. Route + service integration is required.
