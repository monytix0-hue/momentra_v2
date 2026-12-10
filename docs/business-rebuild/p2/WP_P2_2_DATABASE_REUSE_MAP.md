# WP-P2.2 Database Infrastructure Reuse Map

| Component | Disposition |
|---|---|
| `scripts/migrate.ts` | REUSED (+ test URL / V103 refuse) |
| `scripts/reset-database.ts` | REUSED (+ `biz` schema drop) |
| `frds/manifest/MIGRATION_ORDER.txt` | REUSED (append V106/V107) |
| Product buckets `frds/migrations/{personal,group,business,shared}` | REUSED (`business/` hosts additive biz DDL) |
| `docker-compose.test-db.yml` | REUSED |
| Test DB safety guard | EXTENDED (username + connected marker) |
| Extensions pgcrypto / uuid-ossp | EXISTING_REUSE |
| Roles `momentra_app` / workers | EXISTING_REUSE |
| New ORM / second migrator | NOT INTRODUCED |
