# WP-P2.10 End-to-End Integration

**Suite:** `backend/typescript/tests/biz-foundation-integration.test.ts`  
**Result:** **9 PASS / 0 FAIL**  
**Infra:** disposable PG `127.0.0.1:55432` / `momentra_wp_p21_test` / instance `momentra-local-disposable-wp-p21`; Redis `127.0.0.1:56379/15` (stopped after run)

| Journey | Evidence | Result |
|---|---|---|
| Foundation inventory | 29 cmds, events, roles, workers off | PASS |
| Company workspace | create×2, list, settings, invite/redeem, cross-tenant deny, last-owner | PASS |
| Five Moment types | TD/MFG/Retail/Client/Own — setup→caps→activate; forbids; Close→Reopen | PASS |
| Master data | Product/Material/Customer/Location/Channel; no stock/AR tables | PASS |
| Idempotency + events | replay + conflict + single CompanyCreated/outbox | PASS |
| Approvals | configure→submit→self-deny→approve; engines fail-closed | PASS |
| Outbox | claim-scoped publish to `momentra-outbox` | PASS |
| DB catalog | 17 tables; V103=0; V106–V111 present; D-12 cols absent | PASS |
| API | `/v1/biz` + `/api/v1/biz`; legacy quarantined | PASS |

Mandatory DB transaction, authorization, and event boundaries were not mocked.
