# WP-P3.4 Changed File Inventory (uncommitted)

Do **not** commit without subsequent checkpoint authorization.

## Runtime / schema

| Path | Change |
|---|---|
| `frds/migrations/business/V117__biz_settlement_foundation.sql` | NEW — settlement + allocation |
| `frds/manifest/MIGRATION_ORDER.txt` | +V117 |
| `backend/typescript/src/modules/biz/settlement-commands.ts` | NEW |
| `backend/typescript/src/modules/biz/settlement-eligibility.ts` | NEW |
| `backend/typescript/src/modules/biz/command-registry.ts` | +CollectMoney/PaySomeone |
| `backend/typescript/src/modules/biz/command-executor.ts` | dispatch + SETTLEMENT resourceType |
| `backend/typescript/src/modules/biz/schemas.ts` | `settleObligationSchema` |
| `backend/typescript/src/modules/biz/events/registry.ts` | MoneyCollected / MoneyPaid |

## Tests

| Path | Change |
|---|---|
| `backend/typescript/tests/biz-settlement-foundation.test.ts` | NEW |
| `backend/typescript/tests/biz-approval-checkpoint.test.ts` | 33-command set |
| `backend/typescript/tests/biz-approval-foundation.test.ts` | count 33 |
| `backend/typescript/tests/biz-module-isolation.test.ts` | count 33 |
| `backend/typescript/tests/biz-moment-lifecycle.test.ts` | count 33 |
| `backend/typescript/tests/biz-financial-accounts.test.ts` | settlement cmds allowed |
| `backend/typescript/tests/biz-foundation-integration.test.ts` | tables/events/V117 |
| `backend/typescript/tests/biz-command-infrastructure.test.ts` | count drift |
| `backend/typescript/tests/biz-events-outbox*.test.ts` | event inventory |
| `backend/typescript/tests/biz-obligation-foundation.test.ts` | boundary updates |

## Evidence (this folder)

All `WP_P3_4_*.md` listed in EXIT_GATE.

## Excluded from any future checkpoint

APK / iOS / web / Trail / design / credentials / dumps / generated artifacts / unrelated working-tree noise.
