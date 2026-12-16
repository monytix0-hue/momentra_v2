# DATABASE_SCHEMA_DRIFT_REPORT

**Package:** NXT-03.2B  
**Constraint:** states A and B were **not** instantiated. This phase forbids executing candidate migrations. A and B are reconstructed from HEAD / through-V128 SQL. C and D are the live disposable database, which currently contains both V129–V132 and V133.

Read-only evidence: `docs/implementation/nxt-03.2b/evidence/disposable-readonly-inspect.json`

## Database states

| State | Meaning | Instantiated? | How assessed |
|---|---|---|---|
| A | Fresh database from current HEAD | no | HEAD order ends V128; HEAD SQL has none of the V129–V133 objects |
| B | Database upgraded through V128 | no | Same object set as A for V129–V133; V128 checksum identical on HEAD/WT/PMA/ledger |
| C | Database containing V129–V132 | yes, as part of disposable | ledger + `information_schema` / `pg_constraint` |
| D | Database containing V133 and later applicable migrations | yes, same disposable | V133 ledger row + packing columns/constraints |

A D-without-C database was **not** observed. Dirty working-tree order would produce that shape if someone later applied the current dirty manifest to a fresh DB. That apply was not executed.

## Ledger differences

| Ledger name | A/B HEAD fresh | C/D disposable |
|---|---|---|
| Rows | would be 125 after V030/V034/V103 skip policy | **130** |
| V128 | would be present | present, checksum `d1af11eb…` |
| V129–V132 | absent | present; checksums match PMA tip bytes |
| V133 | absent on HEAD apply; present if dirty WT order were applied | present, checksum `076e2ff0…` |

Disposable checksums match source files. No checksum conflict is recorded for the applied V128–V133 names.

A later restore of **different** bytes under the same basename would **not** be detected by the runner, because skip-if-applied does not compare checksums. That is a runner gap, not a current conflict.

## Schema drift: objects

| Object | A/B HEAD SQL | C/D disposable now | Current live API |
|---|---|---|---|
| `core.user_profile.birth_year` | absent (V002 has no such column) | present INTEGER nullable | SELECT/PATCH `/v1/me`, bootstrap |
| `core.user_profile.location_text` | absent | present | same |
| `core.user_profile.location_consent_granted` | absent | present BOOLEAN NOT NULL DEFAULT false | same |
| `ck_user_profile__birth_year` | absent | present | PATCH validation still application-side as well |
| `work.goal.target_amount` / `currency_code` | absent | present | current `createGoal` does not write them |
| `personal.bill` + indexes/FKs | absent | present | current bill routes require the table |
| `personal.recovery_observation_detail.steps_count` | absent | present | current insert omits |
| `personal.recovery_observation_detail.distance_meters` | absent | present | current insert omits |
| recovery activity CHECK including WALK/RUN/CYCLE/STRETCH | V044 CHECK is REST…OTHER only | widened CHECK present | current Zod still REST…OTHER |
| `ck_life_operation_observation__status` including VOIDED | V003/V074 already VOIDED | present with DRAFT/ACTIVE/CORRECTED/VOIDED | already usable without V131 |
| `analytics.attention_capture.duration_minutes` | V043 has no duration column | present + CHECK 1..1440 | current insert omits |
| `collaboration.planning_item` packing columns | absent on HEAD | present | Group packing; not Personal money |
| `finance.financial_account`, `finance.expense`, `finance.budget` | V007 | present | 03.2A / budgets |
| `projection.personal_pulse`, `projection.recent_activity` | V014 | present | Pulse / Activity |

Disposable `personal.bill` constraints observed: `ck_bill__amount`, `ck_bill__status`, `fk_bill__account`, `fk_bill__payment_expense`, indexes `ix_bill__user_status`, `ix_bill__moment`.

## API vs HEAD schema drift

Live working-tree `backend/api` already selects V129 columns and queries `personal.bill`. Against a fresh HEAD database that API would drift:

- GET `/v1/me` / bootstrap: missing `birth_year` → query error
- GET/POST `/v1/personal/bills`: missing `personal.bill` → query error
- budgets: **no** V130 requirement (`finance.budget` is V007)
- attention POST: succeeds without V132
- recovery POST: succeeds without V131 because current enum matches V044
- life-expense / refund: succeed on V007 account/expense tables; 03.2A is application-level

The disposable DB hides this HEAD drift because V129–V132 were applied on 2026-12-15. Passing tests on that DB do **not** prove a HEAD install is schema-complete.

## Runner behaviour

Live migrator (`backend/api/scripts/migrate.ts`) is byte-identical to HEAD `backend/typescript/scripts/migrate.ts`.

| Capability | Behaviour |
|---|---|
| Ledger key | basename only |
| Skip applied | `isApplied` then skip. **No checksum re-verify.** |
| Missing historical versions | If the filename is absent from order **and** disk, the runner never applies it. Fresh HEAD therefore never creates V129–V132. |
| Out-of-order | Applies manifest order, not numeric order. A later insert of V129 after V133 in the file would apply V129 after V133 on a DB that already has V133. |
| `--check-order` | Fails if on-disk SQL is missing from the order file. Passes if missing SQL is also absent from disk. |
| Order lists missing file | `resolveMigrationPath` throws `Migration file not found` |
| V030 | always skipped; not ledgered |
| V103 | skipped unless `ALLOW_DESTRUCTIVE_V103=1` on a throwaway DB |
| V034 | validation; not ledgered |
| Already-exists path | some errors that include `already exists` may skip and still mark applied if the file-specific verify returns true. V129–V133 have no custom verify; default verify returns true. |

The runner **does** support applying a previously missing historical version **after** a later version has been ledgered, as long as the SQL is additive and the filename is newly listed. It does **not** rewrite earlier ledger rows. That is forward application, not history rewrite.

The runner **does not** support detecting a checksum change of an already-applied file.

## Checksum policy for a later restore

Restore must copy PMA tip bytes **unchanged** so disposable ledger checksums remain valid. Do not rewrite applied SQL. Do not renumber V129–V132. Do not delete V133.

## Outbox (read-only)

| status | count |
|---|---|
| PENDING | 498 |
| PROCESSING | 0 |
| PUBLISHED | 0 rows in the grouped census |

This 03.2B inspection issued SELECT only. PENDING remains 498, unchanged from the post-03.2A census. Workers were not started. Events were not claimed, replayed, acknowledged, or purged.

## Production

No production or remote database was accessed. `migration-status.ts` was not run, because it loads ordinary `DATABASE_URL`.
