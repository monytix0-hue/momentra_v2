# P1.6 Location and Resource Scope

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Transfer authority

{
  "schemaVersion": "1.0.0-draft",
  "baselineCommit": "7063dff8671734c70dfd16009b26a46626e46e36",
  "baselineTag": "business-rebuild-p0-complete",
  "phase": "P1.6",
  "assignmentRequired": true,
  "transferRequires": [
    "PERM-LOC-SOURCE",
    "PERM-LOC-DEST",
    "PERM-INV-MOVE"
  ],
  "catalogueVsPhysical": "Shared catalogue read does not grant physical stock consumption",
  "crossLocationDeniedByDefault": true
}

Retail stores, warehouses, manufacturing facilities, and custody locations use **assignment + grants**. Transfers require **source and destination** permissions.
