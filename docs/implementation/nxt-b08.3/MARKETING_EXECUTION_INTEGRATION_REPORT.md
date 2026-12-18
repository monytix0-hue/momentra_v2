# Marketing execution integration (B08.3)

## Scope

Client Campaign and Own Business Campaign remain distinct Moment types.

## Native sheets (Compose + SwiftUI)

| Feature | Command | Notes |
|---------|---------|-------|
| Creative | RecordCampaignCreative | DRAFT status |
| Calendar | UpsertCampaignCalendarEntry | entryDate required |
| Activity | RecordCampaignActivity | activityType + occurredOn |
| Result | RecordCampaignResult | metric/unit/observed/period |
| Correct result | CorrectCampaignResult | available via API; form follows same contract |

## Zero-posting

Re-verified in `biz-nxt-b08-2-closure-journeys.test.ts` — RecordCampaignResult does not change journals, obligations, inventory movements, journal net, or on-hand qty.

## Own Business Campaign

Client invoice / collection / receivable Quick Adds remain eligibility-blocked. UI warns on result sheet.

## Visual

Obsidian campaign accents preserved on Marketing surfaces; execution sheets nest under Add tab (no generic ERP forms / WebViews).
