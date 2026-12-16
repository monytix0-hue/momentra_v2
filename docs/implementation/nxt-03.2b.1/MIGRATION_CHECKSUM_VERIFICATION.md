# MIGRATION_CHECKSUM_VERIFICATION

**Package:** NXT-03.2B.1  
**Migrator:** `backend/api/scripts/migrate.ts`

Restored V129 and V130 bytes match PMA source and the rehearsal ledgers. Repeat execution skipped already-applied names and left `applied_at` unchanged.

## 1. Source checksums

| File | SHA-256 | Bytes |
|---|---|---|
| V129 | `45381d31f5ad0de4c6a7de2d201b81ef427fe59a99492c6b960c7d82135cd31f` | 1337 |
| V130 | `7d72e71f552c4bdfc5d09c1cb32da385f8a76afb89f2592b9c1e69ca56591977` | 2209 |
| V128 | `d1af11eb7b9f630943ff9b771802b4b7382c14df4b564a8fcb804855f31923e4` | 5881 |
| Dirty V133 | `076e2ff0dcae0f2bdcf9931b296625b479e0ff967b973823e19f8e33c78887b3` | 1634 |

PMA `git show` copies for V129 and V130 compare identical to the restored files. Evidence: `evidence/migrate/source_checksums.txt`

## 2. Ledger checksums after rehearsal

Independent comparison of file SHA-256 against `public.momentra_migration_ledger.checksum`. Evidence: `evidence/migrate/ledger_checksum_compare.txt`

### Fresh approved-name database `momentra_wp_p21_test` on the rehearsal instance

| Migration | Ledger checksum | File match | applied_at |
|---|---|---|---|
| V128 | `d1af11eb…1923e4` | MATCH | 2026-12-16 07:38:45.725009+00 |
| V129 | `45381d31…35cd31f` | MATCH | 2026-12-16 07:38:45.752086+00 |
| V130 | `7d72e71f…56591977` | MATCH | 2026-12-16 07:38:45.763941+00 |
| V133 | `076e2ff0…c78887b3` | MATCH | 2026-12-16 07:38:45.764789+00 |

### Upgrade fixture `momentra_nxt032b1_upgrade`

V129 and V130 ledger checksums MATCH the restored files. `applied_at` is later than V128, after the V128-through install.

### Later-migration fixture `momentra_nxt032b1_later`

V133 was ledgered first. V129 and V130 were applied afterwards. All three checksums MATCH the on-disk files.

The original shared database, after restore of that container, still stores the same V129 and V130 checksums. This package did not migrate that database.

## 3. Runner checksum behavior

`markApplied` records `sha256` of the SQL text. The skip path in `runMigrationFile` checks ledger basename presence only:

```182:186:backend/api/scripts/migrate.ts
  const isValidation = file.startsWith('V034');
  if (!isValidation && (await isApplied(client, file)) && (await verifyMigrationApplied(client, file))) {
    console.log('SKIP (ledger):', file);
    return 'skip';
  }
```

Scenario C re-ran the migrator against a database that already contained matching V129 and V130 checksums. The runner skipped those names. Evidence: `evidence/migrate/C_repeat_install.log`

```
SKIP (ledger): V129__user_profile_account_fields.sql
SKIP (ledger): V130__personal_money_goal_target_and_bill.sql
SKIP (ledger): V133__planning_item_packing_fields.sql
```

`applied_at` after that repeat remained the original Scenario A timestamps. Evidence: `evidence/migrate/C_applied_at_after_repeat.txt`

Checksum identity was verified independently against source bytes and ledger rows. The skip path does not re-hash an already ledgered file. Historical SQL was left unchanged, so this rehearsal had matching checksums on every restored name.

## 4. Repeated execution

Scenario C completed with `Schema installation complete`. Ledger count stayed 128. No second apply of V129 or V130 occurred.

## 5. Verdict

Restored V129 and V130 checksums match PMA source and every rehearsal ledger. Repeat execution is skip-stable for matching ledger rows. The migrator records checksums at apply time and skips by basename afterwards.
