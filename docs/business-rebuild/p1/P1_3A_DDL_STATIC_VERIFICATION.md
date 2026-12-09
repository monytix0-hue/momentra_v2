# P1.3A Draft DDL Static Verification

**Path:** `docs/business-rebuild/p1/draft-ddl/biz_rebuild_design_only.sql`  
**Executed:** NO  
**Registered in frds:** NO

| Check | Result |
|---|---|
| CREATE-only (no DROP/TRUNCATE) | PASS |
| Schema-qualified `biz.*` | PASS |
| Table count vs registry | 76 / 76 |
| FLOAT/DOUBLE absent | PASS (design types NUMERIC/UUID/TEXT/…) |
| Legacy `business.*` FK refs in draft | NONE |
| V103 references | NONE |
| Object ordering documented | PASS |

{
  "syntax": "Static review only \u2014 CREATE SCHEMA/TABLE IF NOT EXISTS; NOT EXECUTED",
  "objectOrdering": "company \u2192 moment \u2192 masters \u2192 tax/fx \u2192 finance \u2192 inventory \u2192 orders \u2192 transfers \u2192 mfg \u2192 marketing \u2192 plans",
  "dataTypes": "UUID, TEXT, BOOLEAN, TIMESTAMPTZ, DATE, NUMERIC(19,4|18,6|18,8), JSONB, CHAR(3), INT, BIGINT, TEXT[] \u2014 no FLOAT/DOUBLE",
  "fkCompatibility": "Composite tenant FKs require UNIQUE(company_id, moment_id) on business_moment \u2014 present",
  "unsafeDestructive": "NONE in draft DDL",
  "legacyRefs": "NONE from biz draft to business.*",
  "frdsDiscovery": false,
  "executed": false
}

Any executable verification requires a separately authorized disposable database.
