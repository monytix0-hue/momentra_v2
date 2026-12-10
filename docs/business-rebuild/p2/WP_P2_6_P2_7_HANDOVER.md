# WP-P2.7 Handover (from WP-P2.6)

**Next eligible:** WP-P2.7 (per frozen dependency graph — do not start without explicit authorization)

## Provided by WP-P2.6
- M3 master tables (V109) + system UOM seed
- executeBizCommand master subset + search/list queries
- Company-scoped product/party/category/location/channel/UOM conversion
- Authz-integrated writes/reads; audit + outbox on mutations
- No finance/inventory side effects from master creates

## WP-P2.7 must
- Not weaken company ownership or restricted-Moment masking
- Not treat master default prices as posted valuation
- Not rewrite historical tax snapshots from master metadata edits
- Keep emergency disabled; keep workers inactive until authorized
- Not implement client UI unless separately authorized

Do not start WP-P2.7 without explicit authorization.
