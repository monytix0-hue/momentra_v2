# Marketing v6 — legacy activityType → lifecycle mapping

Compatibility report for Development Delta §2. Posted money and results are never reclassified.

| Legacy `activityType` | Lifecycle stage | Operational action | Notes |
| --- | --- | --- | --- |
| Creative | CREATE | CREATIVE | |
| Publish | EXECUTE | PUBLISH | |
| Booking | PREPARE | BOOKING | |
| Event | EXECUTE | EVENT | |
| Outreach | EXECUTE | OUTREACH | |
| Research | PLAN | RESEARCH | |
| Reporting / Report | MEASURE / REVIEW | REPORTING | Report → REVIEW |
| Hold | OPTIMIZE | OTHER | Hold updates remain UPDATE events |
| Unknown / free text | — | OTHER | `legacyUnclassified = true` → Legacy / Unclassified |

Projection retains the original operational `activityType` for evidence, booking, and approval gates. New writes persist `lifecycleStage`, `activityScope`, and server-derived `channelFamily` alongside it.
