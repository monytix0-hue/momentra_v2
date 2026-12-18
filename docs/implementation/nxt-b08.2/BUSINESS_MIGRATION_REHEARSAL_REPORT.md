# Business Migration Rehearsal Report — NXT-B08.2

## Scenario A — Fresh installation

- Target: `momentra-b082-rehearsal-postgres` / volume `momentra_b082_rehearsal_pgdata` / `:55442`
- Result: full chain through V144 **PASS** (after correcting corrupted header on first V141 attempt)
- Evidence: `evidence/REHEARSAL_RESUME_V141_V144.txt`

## Scenario B — Existing database upgrade

- Target: `momentra-nxt032f-postgres` / `momentra_nxt032f_pgdata` / `:55432`
- Pre: `biz.business_plan` absent
- Post: V141–V144 OK; existing biz tables retained
- Outbox: not acknowledged; counts grew only via new test inserts
- Evidence: `evidence/ACCEPTANCE_UPGRADE_V141_V144.txt`

## Scenario C — Repeat execution

- Re-run `--install-only` on rehearsal → all V141–V144 **SKIP (ledger)**
- No duplicate tables
- Evidence: `evidence/REHEARSAL_REPEAT.txt`

## Scenario D — Failure recovery

- First V141 apply failed on syntax (bad header injection) → ledger without V141
- Forward-repair: rewrite SQL → resume install → V141–V144 applied
- Evidence: `evidence/SCENARIO_D_FAILURE_RECOVERY.txt`

## Scenario E — Isolation

- New tables FK to `biz.company` / `(company_id, moment_id)`
- `biz.moment_relationship` **absent** (E deferred)
- Cross-company command denial covered in journeys
