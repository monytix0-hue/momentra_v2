# PERSONAL_ACTIVITY_REPORT

## HTML vs NXT-03
V4.5 Activity center: search4 + type4 + View. Memory uses domain chips All/Money/Fitness/….  
NXT-03 item 10 requested All/Money/Lifestyle/Relationships/Future, Today/Yesterday/Week/Month/Year, and kind chips. PMA C-07: those chips are a proposal, not already on the V4.5 Activity center. Native keeps HTML search + type select and adds the requested chips.

## Week filter contract
DOCX chapter 26 and NXT-03 name a Week chip. They do not define ISO week versus a rolling 7-day window. PMA period chips use `occurredAt`.

Native Week on both platforms: inclusive rolling window `occurredAt` date in `[today − 6 days, today]`.

Unit-test fixture today `2026-12-16`:

- Week includes Coffee (`2026-12-16`), Calm (`2026-12-15`), Run (`2026-12-10`)
- Week excludes Milestone (`2026-11-01`)

The earlier test expectation `{Coffee, Calm}` omitted Run even though `2026-12-10` is `today.minusDays(6)`. That assertion was corrected to `{Coffee, Calm, Run}` and the later 10:21 unit-test run passed. See `ANDROID_BUILD_TEST_REPORT.md`.

Life / Memory Week chips remain the HTML period control. They are not the Activity date filter.

Default Activity date chip on production is **Year**, so upcoming HTML-style plans are not hidden.

## Production device
`16_production_activity.png`: Activity center, search, type All, live type chips (OPPORTUNITY_RECORDED, Learning, Milestone), Domain/Date/Kind chips, insights `50 records in this filter combination`. Activity cards sit below the first viewport.

`17_production_activity_filters.png`: Money + Today + Expenses reduced the insight count to **0**. Filter combination executed.

Continuation recapture of activity cards after scroll: **NOT_EXECUTED** (A059 disconnected).

## Data refresh
Disposable GET `/v1/personal/activity` after expense writes still returned `items: []` on continuation reverify (`evidence/backend/reverify_activity_a.json`). Pulse `widgetPayload` empty on the earlier GET. Expense rows persist in `finance.expense`. Activity projection did not refresh.

Outbox on the disposable instance: **163 PENDING** (`evidence/backend/reverify_outbox.txt`). Workers were not started: `backend/workers` import `backend/typescript/src/platform/...`, and `backend/typescript` currently contains only `scripts/`. Redis is not published on host `6379`. Recorded as a projection/worker gap, not as isolation proof from empty feeds alone.

User B activity also empty; Coffee/RefundLunch strings were absent. Isolation of the empty projection is weak evidence.

## Edit / delete
Detail overlay supports description edit (ungated success is not claimed), delete confirmation, expense void when activity id is a UUID. Non-expense delete gated. iOS now prefers `activityPayload.expenseId` when present, matching Android refund lookup.
