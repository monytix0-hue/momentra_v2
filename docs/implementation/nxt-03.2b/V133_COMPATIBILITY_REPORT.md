# V133_COMPATIBILITY_REPORT

**Package:** NXT-03.2B  
**V133 file:** `frds/migrations/group/V133__planning_item_packing_fields.sql`  
**SHA-256:** `076e2ff0dcae0f2bdcf9931b296625b479e0ff967b973823e19f8e33c78887b3`  
**Bytes:** 1634  
**Status on this tree:** untracked; listed on dirty `MIGRATION_ORDER.txt`; **absent from HEAD and PMA tip**

## Purpose

V133 adds Trip packing fields on `collaboration.planning_item`:

- `packing_scope` TEXT, CHECK null or `PERSONAL` / `SHARED`
- `assigned_participant_id` UUID, FK to `collaboration.moment_participant(participant_id, moment_id)`
- `quantity` INTEGER NOT NULL DEFAULT 1, CHECK `quantity >= 1`

It is Group collaboration schema. It is not a Personal money, profile, bill, movement, or attention migration.

## Object overlap with V129–V132

| Migration | Objects | Overlap with V133 |
|---|---|---|
| V129 | `core.user_profile` columns | none |
| V130 | `work.goal` columns; `personal.bill` | none |
| V131 | recovery observation metrics; observation status CHECK | none |
| V132 | `analytics.attention_capture.duration_minutes` | none |

V133 does not depend on V129–V132. V129–V132 do not depend on V133.

Disposable evidence shows all five applied: V129–V132 at 2026-12-15 14:14:20Z, V133 at 2026-12-16 06:14:26Z. Packing columns and V129–V132 columns coexist.

## Order compatibility

| Sequence | Fresh install result | Notes |
|---|---|---|
| HEAD V001…V128 | no V133 packing columns | current committed inventory |
| Dirty WT V128 → V133 | packing columns present; **no** V129–V132 Personal schema | incoherent for Personal `/v1/me` and bills |
| PMA V128 → V129 → V132 | Personal PMA schema; **no** V133 | PMA never listed V133 |
| Coherent later sequence V128 → V129–V132 → V133 | both families present | matches disposable ledger order; not applied in this phase |

Applying V133 immediately after V128 on a fresh HEAD database would create a Group packing schema while leaving Personal `/v1/me` and `personal.bill` missing. That is an order/completeness defect, not a V133 SQL conflict.

## Runner behaviour if V133 is already ledgered

On the disposable DB, V133 is already applied. A later restore of V129–V132:

- If the restored names are inserted **before** V133 in `MIGRATION_ORDER.txt`, the runner walks V129–V132 first. Ledger skip leaves V133 untouched. Fresh DBs receive the historical sequence.
- If the restored names are appended **after** V133, a database that already has V133 will apply missing V129–V132 **out of numeric/historical order**. Additive `IF NOT EXISTS` SQL would still succeed. Ledger `applied_at` would then disagree with filename order.

The runner applies whatever order the manifest lists. It does not sort by version number. It does not refuse a missing historical version if that filename is absent from both disk and order.

`--check-order` currently passes on the dirty tree because V133 is on disk **and** in the order file. Restoring V129–V132 onto disk **without** adding them to the order file would fail `--check-order`. Listing them in the order file without the SQL files would fail at `resolveMigrationPath`.

## Classification

**UNRELATED** to the Personal V129–V132 restore decision. Keep V133 as a separate Group packing approval. Do not use V133 as a substitute for V129–V132. Do not drop V133 from the disposable ledger.

## Impact

| Context | Impact |
|---|---|
| Personal | none from V133 objects |
| Group | packing fields on planning items |
| Business | none |

NXT-03.2A financial-account repair does not read V133 columns.

## This phase

V133 was not executed, restored, renumbered, or rewritten. Dirty-tree listing of V133 is recorded only.
