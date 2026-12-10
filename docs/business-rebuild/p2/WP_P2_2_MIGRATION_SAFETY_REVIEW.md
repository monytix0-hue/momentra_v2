# WP-P2.2 Migration Safety Review

## Pre-execution static review

| Check | Result |
|---|---|
| `DROP SCHEMA` / `DROP TABLE` / `TRUNCATE` | NONE |
| `DELETE` against legacy data | NONE |
| Legacy `business.*` mutation | NONE |
| V103 references (executable) | NONE |
| Unapproved extension install | Only `IF NOT EXISTS` pgcrypto/uuid-ossp |
| Privilege escalation to PUBLIC | REVOKED |

## Runtime guards

- `MOMENTRA_REQUIRE_TEST_DB=1` → no remote `DATABASE_URL` fallback
- URL identity: host + port + dbname + **username `momentra_test`**
- Instance env: `MOMENTRA_TEST_DB_INSTANCE_ID` must equal approved disposable id
- Connected identity: `current_database` + `current_user` + provisioning marker `instance_id`
- Marker created only by compose/init helpers — not by migrate/reset on arbitrary URLs
- `ALLOW_DESTRUCTIVE_V103=1` refuses migrator entirely
- V103 remains blocked by `isV103TeardownBlocked`

## Transaction semantics

Migrator wraps each file in `BEGIN`/`COMMIT` with `ROLLBACK` on failure. Controlled failure probe confirmed no leftover objects.
