# WP-P2.8-C Regression Reconciliation (118 vs 106 vs 139)

## Prior checkpoints
| Inventory | Count | Composition |
|---|---|---|
| WP-P2.7 complete | **118 PASS** | 92 (P2.6-C) + 26 (P2.7 command infra) |
| WP-P2.8 interim focused | **106 PASS** | module(11)+company(16)+authz(14)+moment(19)+master(13)+command(26)+approval-foundation(7) — **omitted** safety(11) + database-foundation(8) |
| Math check | 106 − 7 + 11 + 8 = **118** | Interim omitted safety+db; added foundation |

## This checkpoint
| Inventory | Count |
|---|---|
| Complete comparable Business (P2.1–P2.7) | 118 |
| + biz-approval-foundation | +7 |
| + biz-approval-checkpoint | +14 |
| **Total** | **139 PASS / 0 FAIL** |

### Exact command
```
npx tsx --test \
  tests/biz-module-isolation.test.ts \
  tests/biz-database-foundation.test.ts \
  tests/biz-company-workspace.test.ts \
  tests/biz-authorization.test.ts \
  tests/biz-moment-lifecycle.test.ts \
  tests/biz-master-data.test.ts \
  tests/test-database-safety.test.ts \
  tests/biz-command-infrastructure.test.ts \
  tests/biz-approval-foundation.test.ts \
  tests/biz-approval-checkpoint.test.ts
→ 139 PASS / 0 FAIL (exit 0)
```

No mandatory prior tests removed. New tests are additive.
