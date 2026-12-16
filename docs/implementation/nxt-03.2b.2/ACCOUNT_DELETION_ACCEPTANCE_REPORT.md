# ACCOUNT_DELETION_ACCEPTANCE_REPORT

**Package:** NXT-03.2B.2  
**Target:** isolated disposable `momentra_wp_p21_test`  
**Marker:** `momentra-local-disposable-wp-p21`  
**Clean identity before binding rerun:** start `2026-12-16 09:20:26.572211+00`, outbox 0  
**Firebase:** `X-Dev-Firebase-Uid` test double. No real Firebase identity was deleted.  
**Original 498 PENDING database:** unused during these tests.

## Original S7 contract

Log: `evidence/api/s7-account-clean.log`

S7 assertions were not weakened. `DELETE /me performs principal-owned erasure` still expects HTTP 200, `status = DELETED`, consents withdrawn, and erased demographics.

| Result | Value |
|---|---|
| Tests | 10 |
| Pass | 10 |
| Fail | 0 |
| `DELETE /me` | 200 |

Before repair, isolated S7 returned 500 `null value in column "push_token"`. Evidence: `evidence/api/s7-account-before-repair.log`.

## NXT-03.2B.2 deletion suite

Log: `evidence/api/account-deletion-acceptance-clean.log`

| # | Case | Result |
|---|---|---|
| 1 | Authenticated account deletion | PASS |
| 2 | Unauthenticated request rejection | PASS — 401 |
| 3 | Cross-user deletion prevention | PASS |
| 4 | Push-token removal without constraint violation | PASS — two device rows deleted |
| 5 | Personal data handling | PASS |
| 6 | Financial record integrity, including refund on selected account | PASS |
| 6b | Personal budgets and bills retained | PASS |
| 7 | Shared Group expenses and settlements preserved | PASS |
| 8 | Group organizer blocked until transfer | PASS — 400, profile stays ACTIVE |
| 9–10 | Session invalidation and deleted-account access rejection | PASS — 401 |
| 11 | Firebase deletion test double | PASS — API tombstone; no real Firebase delete |
| 12 | Repeated deletion request | PASS — second call 401 |
| 13 | Interrupted deletion and retry | PASS — rollback left ACTIVE + device row; retry 200 |
| 14 | Required failure does not return success | PASS — organizer 400 |
| 15 | No false success | PASS — 200 only when profile is DELETED |
| 16 | Business fail-closed | PASS — 501 / 501 |

**16 pass / 0 fail.**

## Synthetic coverage

The deletion suite created:

- Personal-only users
- Users with multiple financial accounts
- Users with expenses and refunds
- Users with Activity rows
- Group members
- Group organizers with remaining members
- Shared Group expenses and settlements
- Users with two devices and two push tokens

## Typecheck

`npx tsc --noEmit` exited 0. Evidence: `evidence/typecheck/tsc-noemit.txt`.
