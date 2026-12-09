# P1.6 Memory, Story, and Export Security

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Story access policy

{
  "schemaVersion": "1.0.0-draft",
  "baselineCommit": "7063dff8671734c70dfd16009b26a46626e46e36",
  "baselineTag": "business-rebuild-p0-complete",
  "phase": "P1.6",
  "membershipRecheckOnRead": true,
  "exportRequires": [
    "PERM-STORY-EXPORT"
  ],
  "snapshotImmutable": true
}

Memory mappings (15) require active membership recheck on read.
