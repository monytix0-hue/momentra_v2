# Business gated action closure (B08.3)

## Method

Each previously gated Save was enabled only after confirming the executable `/v1/biz` command, validation fields, and authorization permission from B08.2 contracts.

## Closures

| Prior gate | Command | Authz | Native Save |
|------------|---------|-------|-------------|
| Change a plan | `CreateBusinessPlan`, `ReviseBusinessPlan`, `DefineBusinessTarget`, `ReviseBusinessTarget` | `PERM-PLAN-WRITE` | Enabled |
| Share an update | `PostBusinessUpdate` | `PERM-ACT-WRITE` | Enabled |
| Marketing creative/calendar/activity | `RecordCampaignCreative`, `UpsertCampaignCalendarEntry`, `RecordCampaignActivity` | `PERM-MKT-CREATIVE` | Enabled |
| Record campaign result | `RecordCampaignResult` / `CorrectCampaignResult` | `PERM-MKT-RESULTS` | Enabled |
| Document Center catalog | `GET …/documents` (+ Register when media COMPLETED) | Moment ACL + `PERM-ACT-WRITE` on register | List live |

## Still gated / out of scope

| Item | Reason |
|------|--------|
| Reimbursements | No dedicated reimbursement command |
| Generic Moment relationship create | V145 deferred |
| Story export | B09 |
| Invented target progress % | Explicitly withheld until operational actuals |

## Evidence

- Android: `BusinessClosureForms.kt`, ungated `BizTradingHubUtilityAction`
- iOS: `BusinessClosureForms.swift`, `hasLiveBackend = true`
- API re-verify: `evidence/CLOSURE_JOURNEYS_RERUN.txt` — 4/4 PASS
