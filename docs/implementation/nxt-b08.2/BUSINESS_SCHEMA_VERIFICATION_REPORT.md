# Business Schema Verification Report — NXT-B08.2

Verified on rehearsal + nxt032f:

| Object | Present |
|---|---|
| `biz.business_plan` | YES |
| `biz.business_target` | YES |
| `biz.business_plan_revision` | YES |
| `biz.business_update` | YES |
| `biz.business_update_correction` | YES |
| `biz.document_registry` | YES |
| `biz.campaign_creative` | YES |
| `biz.campaign_calendar_entry` | YES |
| `biz.campaign_activity` | YES |
| `biz.campaign_result` | YES |
| `biz.moment_relationship` | **NO** (deferred) |

Constraints: company/moment FKs, ACTIVE target unique partial index, document media unique, campaign period check — as proposed in B08.1.
