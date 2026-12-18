# NXT-B09 Business Stories use shared native host; Save needs biz.business_story schema

## Decided

Business Stories use one shared native Story host with industry-specific eight-page catalogs from `momentra_business_stories_v1.html`. Live previews compose from existing pulse/projections on the plum/gold Story canvas inside Unified Obsidian. Save must return `BlockedPendingSchema` until an approved `biz.business_story*` migration exists — `core.moment_story` cannot FK `biz.business_moment`. Own Campaign composers omit client invoice, collection, and receivable metrics. Gate A and Gate B stay PARTIAL until fixture reconcile, persistence, PDF export, and device/iOS runtime pass. Stop before B10.

## Tried and ruled out

- Reusing `core.moment_story` for Business save without `core.moment` rows.
- Inventing PDF/image export infrastructure.
- Claiming fixture or device visual PASS without disposable Postgres or A059.
- Integrating V145.
- Reporting Save success from local-only persistence.

## Watch out

- Restaurant and Services must not open a Retail Story.
- Share text must strip UUIDs and RESTRICTED metrics.
- Do not ack disposable outbox.
- Original fingerprint `498|0|40489f…` is reference-only while the protected host is absent.
- Keep GroupSheets compile fixes out of Business Story commits.
