# NXT-00.1 — Personal backend dependency audit

**Compare:** PMA tip `692a7f75` vs main HEAD `227f4769`  
**Scope:** Identify commits, migrations, API/service changes, minimum coherent Personal integration.  
**Not done:** No backend file edits; no migrations executed.

---

## 1. The 19 commits (`227f4769..692a7f75`)

| SHA | Subject | Role |
|-----|---------|------|
| `986d4ec9` | R01 personal account→expense E2E | Audit/test |
| `1555b0f2` | Sanitized R01 evidence md | Docs |
| `08d10be3` | R02 screen traceability + R03 Business isolation | Audit — **keep Business fail-closed** |
| `e7338e32` | ME00 unified Moment engine audit | Architecture docs |
| `d994b8cb` | ME01 Personal closure + ME02 Group expense-create | Platform + tests |
| `3942c664` | ME01/ME02 checkpoint docs | Docs |
| `48d49b68` | ME02-C historical fingerprint / Group integrity | Idempotency platform |
| `65749be5` | F01–F07 shell, durable drafts, isolation | Foundation (**large**: 197 files) |
| `033fe906` | FC01 checkpoint docs | Docs |
| `b5be2790` | P01 account selection, Activity, integrity | Personal |
| `a7a25378` | P02 LD01-R live-data + refund/void | Personal |
| `629dd908` | P02 closure docs | Docs |
| `db368946` | P03 Stage 0 cumulative refunds / position | Personal finance |
| `6ce3c4be` | P03 Stage 0 docs | Docs |
| `3b7831fe` | P03 Personal Money Stages 1–5 | Personal + **V130** |
| `b24816a4` | P03 docs | Docs |
| `0a57bccb` | P04 experience vs Personal V4.5 | Personal + **V131** |
| `c4d0c6e5` | P04 docs | Docs |
| `692a7f75` | PMA01 Master acceptance / gap closure | Personal + **V132** + acceptance |

**Dependency chain (coherent):** R01–R03 / ME00–ME02c → FC01 (F01–F07) → P01 → P02 → P03 (+V130) → P04 (+V131) → PMA01 (+V132). V129 lands in the F02/foundation line (account profile columns).

---

## 2. Migrations V129–V132 (on PMA tip only)

| Ver | File | Additive summary |
|-----|------|------------------|
| V129 | `frds/migrations/shared/V129__user_profile_account_fields.sql` | `core.user_profile`: `birth_year`, `location_text`, `location_consent_granted` + CHECK |
| V130 | `frds/migrations/personal/V130__personal_money_goal_target_and_bill.sql` | `work.goal` target fields; `personal.bill` table |
| V131 | `frds/migrations/personal/V131__personal_movement_metrics_and_observation_void.sql` | Movement metrics on recovery observations; void support |
| V132 | `frds/migrations/shared/V132__attention_capture_duration_minutes.sql` | `analytics.attention_capture.duration_minutes` (1–1440) |

**HEAD `MIGRATION_ORDER.txt`:** ends at **V128** — these four **absent**.  
**PMA order:** V128 then V129→V132.

---

## 3. Associated API / service / validation (PMA diff highlights)

Aggregate backend+frds stat (partial): **~45 files**, **+6897 / −151** in the sampled `backend/`+`frds/` diff.

Notable paths:

- `backend/typescript/src/modules/personal/{life-expense,life-ops-precision,service}.ts`
- `backend/typescript/src/modules/finance/personal-{bill,budget,income}.ts` (new/expanded)
- `backend/typescript/src/modules/device/bootstrap.ts` — `birth_year`, `accountStates`, runtime availability
- `backend/typescript/src/modules/account/service.ts` — profile fields
- `platform/transaction/run-command.ts`, `platform/idempotency/store.ts` — ME integrity
- Tests: `p01`…`pma01`, `me01`, `me02c`, `r03-business-isolation-http`, `f02-auth-bootstrap`

**On dirty main disk:** untracked `backend/api` **already references** `birth_year` / `durationMinutes` in account/personal modules — schema drift risk if DB lacks V129/V132 (matches F02 learning).

---

## 4. Minimum coherent integration (for Personal functionality)

| Tier | Include | Why |
|------|---------|-----|
| **M0 — Unblock `/v1/me`** | **V129 only** (+ matching account/bootstrap code if not already present) | Prevents birth_year column 500s |
| **M1 — Money Quick Adds** | V129 + **V130** + P03 finance services/routes/tests | Goals/bills/income paths |
| **M2 — Experience** | + **V131** + P04 services | Movement / observation void |
| **M3 — Attention duration** | + **V132** + PMA01 attention wiring | Optional duration chips |
| **Platform integrity** | ME01/ME02c + F-series as already on PMA tip | Idempotency / drafts — needed before claiming E2E |

For **native NXT shell-only (NXT-01):** M0 is enough if `/v1/me` is called.  
For **Personal money screens:** M1 minimum.  
**Do not** enable Business runtime as part of Personal integration.

---

## 5. Ordering, compatibility, rollback

| Topic | Assessment |
|-------|------------|
| Order | Append-only after V128; matches PMA `MIGRATION_ORDER.txt` |
| Compatibility | Additive (`IF NOT EXISTS`, nullable columns) — low destructive risk |
| Rollback | No down migrations in FRDS style — rollback = restore DB snapshot / disposable recreate |
| V103 | Unrelated; remains gated — **do not run** |
| Biz migrations V104–V128 | Already on HEAD order; V129–V132 do not drop biz |

---

## 6. Conflicts with Business rebuild

| Check | Result |
|-------|--------|
| PMA range touches `modules/biz` implementation? | **No material biz feature enablement** in name list |
| R03 commit in range | **Strengthens** Business isolation tests |
| Dirty main Business UI deletions under `apk/`/`momentra/` | Orthogonal WT noise — do not conflate with PMA |
| Risk | Cherry-picking PMA onto dirty main may collide with `backend/typescript` deletes vs `backend/api` layout |

**Policy held:** Business remains fail-closed.

---

## 7. Integration proposal (not applied)

See `V129_V132_INTEGRATION_PLAN.md`.
