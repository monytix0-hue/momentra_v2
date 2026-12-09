# P1.3 Tenant Isolation Contract

## Boundary

**Company** is the authorization boundary. Moments, masters, postings, and grants are company-scoped.

## Guarantees

1. Child rows carry `company_id` and prefer **composite FKs** `(company_id, parent_id)`.
2. Cross-company references rejected at validation and DB FK layers.
3. Connected Moments transfers require **same `company_id`** (D-08); cross-company internal transfer forbidden (D-09 related hard block).
4. Client-supplied company/moment IDs independently authorized; actor from verified auth context only.
5. RLS (if enabled on `biz`) uses `security.is_active_company_member` / backend roles — **defense in depth only**.
6. No unrestricted service-role credentials to clients.
7. Workers: backend role + explicit company scope in job payload; tolerate duplicate delivery.

## Implications

- Pooled connections must set `request.jwt.claim.sub` inside TX when RLS on.
- Admin paths use separate admin auth — not end-user RLS bypass for business data dumps.
