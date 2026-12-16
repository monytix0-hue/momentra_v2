# MIGRATION_SOURCE_INVENTORY

**Package:** NXT-03.2B Migration Reconciliation  
**HEAD:** `3c0b3e49cadce2821dce0f63d1aa3a994c20ad1f`  
**Inspection mode:** read-only. Candidate SQL was not copied into `frds/migrations/`. No migrator install was run.

Version numbers alone are not authority. Filenames, bytes, SHA-256, source commit, and ledger checksums were compared.

## 1. Current HEAD migration inventory

| Surface | Fact |
|---|---|
| HEAD `frds/manifest/MIGRATION_ORDER.txt` | **128** entries. Last entry: `V128__biz_amd_int_001_shared_engine_accounts.sql` |
| HEAD SQL on disk in git | **128** `V*.sql` files |
| HEAD V128 path | `frds/migrations/business/V128__biz_amd_int_001_shared_engine_accounts.sql` |
| HEAD V128 SHA-256 | `d1af11eb7b9f630943ff9b771802b4b7382c14df4b564a8fcb804855f31923e4` (5881 B) |
| HEAD V129–V133 | **absent** from order and from `frds/migrations/` |
| HEAD migrator | `backend/typescript/scripts/migrate.ts` |
| HEAD migrator SHA-256 | `f8c892a180963a8e809ce196ea17d5a79900de21027a650fefb333804dd720cc` (11372 B) |

HEAD order still lists blocked/validation names `V030__production_validation.sql`, `V034__forward_validation.sql`, and `V103__drop_business_v4_teardown.sql`. The normal runner skips V030 and blocked V103 without writing ledger rows. V034 is validation and is not ledgered.

HEAD git search of `frds/migrations` found **no** `birth_year`, `personal.bill`, `steps_count`, attention `duration_minutes`, or `packing_scope`.

## 2. Dirty working-tree order and disk

| Surface | Fact |
|---|---|
| Dirty `MIGRATION_ORDER.txt` | **129** entries. HEAD order plus appended `V133__planning_item_packing_fields.sql` |
| Dirty disk SQL | **129** files: HEAD 128 + V133 |
| V129–V132 SQL on this tree | **absent** |
| `npm run migrate:check-order` | `Order OK: 129 entries cover all on-disk migrations.` This check does **not** require V129–V132 because those files are not on disk. |
| Live working-tree migrator | `backend/api/scripts/migrate.ts`, byte-identical to HEAD `backend/typescript/scripts/migrate.ts` |

Dirty order V128 → V133 skips the Personal schema that V129–V132 provide. That sequence is not a coherent upgrade path.

## 3. V128

| Copy | SHA-256 | Bytes |
|---|---|---|
| HEAD | `d1af11eb7b9f630943ff9b771802b4b7382c14df4b564a8fcb804855f31923e4` | 5881 |
| Dirty WT | same | 5881 |
| PMA worktree `native-rebuild-on-pma01` | same | 5881 |
| Disposable ledger | same checksum | applied 2026-12-15 14:14:20.475Z |

V128 is the shared Business engine accounts migration. It is already on HEAD, PMA, and the disposable ledger. It is not a V129–V132 substitute.

## 4. V133

| Copy | Fact |
|---|---|
| Filename | `frds/migrations/group/V133__planning_item_packing_fields.sql` |
| SHA-256 | `076e2ff0dcae0f2bdcf9931b296625b479e0ff967b973823e19f8e33c78887b3` |
| Bytes | 1634 |
| Git | untracked on this tree |
| HEAD | absent |
| PMA tip `692a7f75` | absent |
| PMA worktree | absent |
| Disposable ledger | applied 2026-12-16 06:14:26.414Z with the same checksum |

V133 adds `collaboration.planning_item.packing_scope`, `assigned_participant_id`, and `quantity`. It is Group packing schema. It does not create V129–V132 objects.

## 5. Missing V129–V132 on this tree

These files exist on PMA tip `692a7f75` and on worktree `.worktrees/native-rebuild-on-pma01`. Bytes on the tip commit and the worktree are identical.

| File | Source commit | SHA-256 | Bytes |
|---|---|---|---|
| `shared/V129__user_profile_account_fields.sql` | `65749be5` F01–F07 foundation | `45381d31f5ad0de4c6a7de2d201b81ef427fe59a99492c6b960c7d82135cd31f` | 1337 |
| `personal/V130__personal_money_goal_target_and_bill.sql` | `3b7831fe` P03 Personal Money | `7d72e71f552c4bdfc5d09c1cb32da385f8a76afb89f2592b9c1e69ca56591977` | 2209 |
| `personal/V131__personal_movement_metrics_and_observation_void.sql` | `0a57bccb` P04 experience | `94217f44f2d91726560fff4920264bedf3e425b5db91d91efcecc08e2ae40c6c` | 3610 |
| `shared/V132__attention_capture_duration_minutes.sql` | `692a7f75` PMA01 | `813da442afe225356bd31ba84e2ea4474f557bdf2ecaebfa051edcab37406c40` | 721 |

PMA `MIGRATION_ORDER.txt` tail: V128, V129, V130, V131, V132. **No V133.**

## 6. PMA tip and the 19 additional commits

**PMA01 tip:** `692a7f7588f4288c4936527def53c3e10a0e391e`  
**Merge-base with current HEAD lineage ancestor `227f4769`:** `227f476945d3080304c19a3a41cdab30c8d6a429`  
**Current PMA worktree HEAD:** `8ad219eb25c452a058661947b1cd91551d5b08a6`

The 19 commits are `227f4769..692a7f75`, as recorded in `docs/implementation/nxt-00.1/PERSONAL_BACKEND_DEPENDENCY_AUDIT.md`. They are not the six later native NR01-R / NR02 commits on the worktree.

| SHA | Subject | Migration landed |
|---|---|---|
| `986d4ec9` | R01 personal account→expense E2E | — |
| `1555b0f2` | Sanitized R01 evidence md | — |
| `08d10be3` | R02 screen traceability + R03 Business isolation | — |
| `e7338e32` | ME00 unified Moment engine audit | — |
| `d994b8cb` | ME01 Personal closure + ME02 Group expense-create | — |
| `3942c664` | ME01/ME02 checkpoint docs | — |
| `48d49b68` | ME02-C historical fingerprint / Group integrity | — |
| `65749be5` | F01–F07 shell, durable drafts, and isolation | **V129** |
| `033fe906` | FC01 checkpoint docs | — |
| `b5be2790` | P01 account selection, Activity, integrity | — |
| `a7a25378` | P02 LD01-R live-data + refund/void | — |
| `629dd908` | P02 closure docs | — |
| `db368946` | P03 Stage 0 cumulative refunds / position | — |
| `6ce3c4be` | P03 Stage 0 docs | — |
| `3b7831fe` | P03 Personal Money Stages 1–5 | **V130** |
| `b24816a4` | P03 docs | — |
| `0a57bccb` | P04 experience vs Personal V4.5 | **V131** |
| `c4d0c6e5` | P04 docs | — |
| `692a7f75` | PMA01 Master acceptance / gap closure | **V132** |

Worktree commits after the tip (`692a7f75..8ad219eb`), not part of the 19:

- `18215f0c` docs(pma01)
- `f1f06eee` NR01-R
- `23e13c5c` NR01-R SHA
- `d92048d8` NR02
- `d552d59c` NR02 SHA
- `8ad219eb` NR02 learning

Wholesale merge of the PMA worktree is out of scope. Cherry-pick of SQL bytes is a later approval decision.

## 7. Disposable database migration ledger

Read-only identity, `MOMENTRA_REQUIRE_TEST_DB=1`:

| Check | Result |
|---|---|
| Host / port | `127.0.0.1:55432` |
| Database / user | `momentra_wp_p21_test` / `momentra_test` |
| Marker | `momentra-local-disposable-wp-p21` |
| Ledger rows | **130** |
| Special names V030 / V034 / V103 | **absent** from ledger, matching skip/validation policy |

Ledger tail checksums match the source files:

| File | Ledger checksum | Applied at |
|---|---|---|
| `V128__biz_amd_int_001_shared_engine_accounts.sql` | `d1af11eb…23e4` | 2026-12-15 14:14:20.475Z |
| `V129__user_profile_account_fields.sql` | `45381d31…d31f` | 2026-12-15 14:14:20.505Z |
| `V130__personal_money_goal_target_and_bill.sql` | `7d72e71f…1977` | 2026-12-15 14:14:20.518Z |
| `V131__personal_movement_metrics_and_observation_void.sql` | `94217f44…0c6c` | 2026-12-15 14:14:20.527Z |
| `V132__attention_capture_duration_minutes.sql` | `813da442…6c40` | 2026-12-15 14:14:20.530Z |
| `V133__planning_item_packing_fields.sql` | `076e2ff0…87b3` | 2026-12-16 06:14:26.414Z |

Evidence: `docs/implementation/nxt-03.2b/evidence/disposable-readonly-inspect.json`

Other local databases observed: `momentra_nxt032_worker`, `postgres`. They were not used as migration targets. Production / remote databases were not accessed.

Ledger math: HEAD order 128 − skipped/unledgered V030, V034, V103 = 125; plus V129–V133 = **130**.

## 8. Prior packages consulted

- `docs/implementation/nxt-03.1/PERSONAL_BACKEND_INTEGRATION_APPROVAL_PACKAGE.md`
- `docs/implementation/nxt-03.1/PERSONAL_FUNCTIONAL_CLOSURE_MATRIX.md`
- `docs/implementation/nxt-03.2/MIGRATION_APPROVAL_PACKAGE.md`
- `docs/implementation/nxt-03.2/MIGRATION_COMPATIBILITY_REPORT.md`
- `docs/implementation/nxt-03.2a/NXT_03_2A_IMPLEMENTATION_AND_VERIFICATION_REPORT.md`
- `docs/implementation/nxt-00.1/PERSONAL_BACKEND_DEPENDENCY_AUDIT.md`
- `docs/implementation/nxt-03/PERSONAL_BACKEND_CONTRACT_MATRIX.md`
- `docs/implementation/nxt-03/V129_V132_INTEGRATION_APPROVAL_PACKAGE.md`

NXT-03.1 already recorded that disposable schema presence is not integration approval. NXT-03.2A repaired account association in application code against the already-migrated disposable DB.

## 9. What this inventory does not do

- Restore V129–V132 onto this tree
- Execute candidate migrations
- Rewrite ledger rows or checksums
- Renumber versions
- Treat dirty V128 → V133 order as approved integration
