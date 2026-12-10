# WP-P2.2 Failure Recovery Report

| Scenario | Result |
|---|---|
| Migrator SQL error | Outer `ROLLBACK`; file not marked applied |
| Controlled in-DB exception after `CREATE TABLE biz._failure_probe` | Probe absent afterward |
| Re-run after successful apply | Ledger skip; structure unchanged |
| V103 opt-in | Migrator refuses while `ALLOW_DESTRUCTIVE_V103=1` |

Recovery instruction: fix SQL → re-run `migrate.ts --install-only` against the disposable DB only.
