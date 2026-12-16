# ACTIVITY_API_VERIFICATION_REPORT

**Package:** NXT-03.2D  
**Route:** `GET /v1/personal/activity`  
**Owner:** `getPersonalActivity` `backend/api/src/modules/projection/service.ts` L1449–1508  
**Router:** `backend/api/src/api/v1/router.ts` L1485–1498  
**Client DB access:** none

## Contract

The route reads `projection.recent_activity` for the authenticated `user_id` and `domain_code='PERSONAL'`.

- Optional `momentId` filters `scope_id`.
- Payload `status=VOIDED` is excluded.
- Ordering is `occurred_at DESC, recent_activity_id DESC`.
- Limit is clamped to 1–50. Default 20.
- Cursor is `occurredAt|recentActivityId`.
- DTO fields: `recentActivityId`, `activityCode`, `title`, `occurredAt`, `activityPayload`.

No Activity type/domain/date query parameters exist. Native date, domain, and kind filters remain client-side.

## Newly generated isolated records

API capture identity at the first isolated postmaster start `2026-12-16 08:11:42.885461+00` (`evidence/api/01_personal_activity_get.json`):

| Check | Result |
|---|---|
| Empty other-user GET | `items: []`, `nextCursor: null` |
| Bank account POST | 201, `financialAccountId` `5f716c75-233e-4ac9-903c-6fee8c4bb8b4` |
| Expense POST | 201, `expenseId` `af729619-b84a-4dec-a96e-f1a14d95f344`, amount `77.00` INR, `P1` / `P1.1` |
| Owner GET | 200, one `EXPENSE_RECORDED`, `recentActivityId` `8b7a3e98-76a1-4a73-9fd4-31e916c46daf` |
| Payload | `expenseId`, `financialAccountId`, `currencyCode=INR`, `categoryCode=P1`, `subcategoryCode=P1.1`, `status=POSTED` |
| Other-user GET after write | `items: []` |
| Pagination capture | `limit` page returned the same single row; `nextCursor: null` because that user had one visible row |

The 03.2D suite then exercised the same GET on later isolated records (`evidence/runtime/04_nxt032d_activity.log`):

| Case | Result |
|---|---|
| Bank expense GET | `recentActivityId` matches the persisted row; account, currency, category present |
| Other-user leak | false |
| Correction | same `recentActivityId`; GET title `NXT032D Corrected` |
| Void | stored payload `VOIDED`; GET omits the voided expense |
| Genuine empty state | empty user GET `items: []`, cursor null |
| Pagination | `limit=1` two pages, distinct `recentActivityId` |
| `momentId` filter | 200, array returned |

## SQL consistency with GET

Passing Activity suite census (`evidence/sql/02_activity_code_census.txt`):

- `EXPENSE_RECORDED` 24
- `REFUND_RECORDED` 4
- `INCOME_RECORDED` 4
- `RECOVERY_RECORDED` 8
- `MOOD_RECORDED` 4
- `ATTENTION_CAPTURED` 4
- `MILESTONE_RECORDED` 3

Correction rows kept the original Activity id and recorded `correctionEventId`. Voided expense rows remained stored with payload `VOIDED` (`evidence/sql/02_expense_refund_activity.txt`). GET excludes those voided rows.

After regression, Group suites added Group Activity codes on the isolated database (`evidence/sql/05_activity_code_census_after_regression.txt`). Personal GET still filters `domain_code='PERSONAL'`.

## Honest limits

- API capture JSON was recorded against the first isolated postmaster start. Later container restarts changed `pg_postmaster_start_time` while preserving volume data. The passing suite and worker logs used later identities, ending at `2026-12-16 08:38:15.227665+00` before restore.
- GET is synchronous read of already-persisted command rows. Newly posted supported commands are visible to GET without waiting for the worker.
- Native clients request `limit=100`. The service caps GET at 50. That existing clamp was not changed.

## Verdict

Newly generated isolated Personal Activity is returned by the owner-filtered GET. Empty states are genuine empty arrays. Corrected rows stay visible. Voided rows stay stored and hidden from GET. No fabricated native Activity was introduced.
