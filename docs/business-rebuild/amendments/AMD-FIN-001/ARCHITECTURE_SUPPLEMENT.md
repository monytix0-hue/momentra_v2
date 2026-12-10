# AMD-FIN-001 — Architecture Supplement

**Status:** APPROVED for implementation (this checkpoint)  
**Does not modify:** original freeze `c85b4cda…`, AMD-D12-001

## Genuine gap closed

Frozen `postingEffects` `opening_ar`/`opening_ap` lacked JT templates and journal table-map entries. Supplement authorizes JT_OPENING_AR/AP with EQUITY offset and cutover semantics.

## Anchors

- Original freeze: `c85b4cda437971cfebe43bf0b93b78fe56e97af2`
- Manifest raw SHA-256: `7ae0b8bd…f30fdf0` (unchanged)
- Manifest self-checksum: `fc5bc9b6…62d5df` (unchanged)
- P3.3 obligation foundation: `2f281df1858a6e4453fdc4f8ed6f3c8750317985`

## Runtime summary

- Migration **V116**
- Cutover column `biz.company.accounting_cutover_on`
- Obligation columns: `original_obligation_on`, `opening_classification`, `journal_entry_id`
- Commands: RecordOpeningReceivable/Payable post balanced journals atomically
- Completeness: JOURNAL_BACKED verified via linked journal evidence
- Risk: opening → MEDIUM (`amd-fin-001.v1`)
- Settlement eligibility: still false until WP-P3.4 engine + checks
