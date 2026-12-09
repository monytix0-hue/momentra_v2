# P1.1 Unified Domain Architecture

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**Status:** Design architecture — not implemented.
**P1.1A:** Product decisions locked (`PRODUCT_OWNER_APPROVED`); see `P1_1A_EXIT_GATE.md`.

## Canonical hierarchy

```
Company Workspace          ← authorization boundary
  └── Business Moments     ← selectable industry Moment types (1..n per company)
        └── Industry capabilities   ← setup preferences / gates (not separate ledgers)
              └── Operational records   ← commands / facts
                    └── Domain events       ← outbox
                          └── Read projections    ← Pulse / Moments / Life / Memory
                                └── Intelligence & Memory   ← stories, patterns, AI facts
```

## Company Workspace

- **Company** is the authorization and tenancy boundary (Trading V5.1 §1; shared across industries).
- An authorized user may belong to **multiple companies**.
- Company-scoped masters (catalogue, parties, locations) may be **shared** into Moments; balances are not copied on share.
- Membership, roles, and grants are enforced server-side; UI role preview is never authority.

## Business Moments

Five selectable Moment types (see `registries/moment-types.json`):

| Moment type ID | Product label | Unifies |
|---|---|---|
| `TRADING_DISTRIBUTION` | Trading & Distribution | Trading, wholesale, distribution, dealership |
| `MANUFACTURING` | Manufacturing & Job Work | Make & sell, MTO, Give/Take job work |
| `RETAIL_STORE` | Retail Store | Counter retail (Restaurant/Consumer out of scope) |
| `CLIENT_CAMPAIGN` | Client Campaign | Agency delivery for external client |
| `OWN_BUSINESS_CAMPAIGN` | Own Business Campaign | Own-brand marketing (no client AR) |

Restaurant and Consumer Service are **outside** this implementation baseline.

## Ownership, visibility, sharing

| Scope | Owns | Visible to | Notes |
|---|---|---|---|
| Company | Masters, membership, shared catalogue | Company members per grant | SKU uniqueness at company |
| Moment | Operational ledger, plans, projections | Moment members per role | Type immutable after financial posting (campaigns) |
| Shared / Connected | Transfer requests, catalogue shares | Authorized Moments **same company** by default | External inter-company needs separate policy |
| Custody | Customer-owned material (Take job work) | Production roles | **Never** company-owned inventory |

Moment-specific vs company-wide:

- **Company-wide:** product/party/location identity, tax jurisdiction defaults, user identity.
- **Moment-specific:** invoices, stock balances (per location), campaign activities, production runs, targets, GST enablement, opening balances.

## Industry capabilities vs Moment type

Capabilities selected in setup (**Buy & resell / Distribute / …** or **Make & sell / MTO / job work**) change emphasis, widgets, and optional modules. They **do not** fork the financial or inventory engines.

Capability availability ≠ user authorization (see capability matrix).

## Event and projection flow (target)

1. Client issues **command** with `Idempotency-Key` → Zod validate → governance assert.
2. `runCommand` transaction: write facts + domain event + outbox + audit.
3. Outbox dispatcher → BullMQ → projection / analytics / notification / memory workers.
4. Surfaces read **projections only**; every card drills to source lineage.
5. Missing data → `Not recorded` / `unknown` / coverage — **never invent zero**.

## Shared platform reuse

New Business must build on retained Express/Zod/Firebase/`runCommand`/idempotency/outbox/BullMQ/governance/OpenAPI patterns documented in `P1_1_EXISTING_INFRASTRUCTURE_MAPPING.md`.

**Do not restore** deleted `modules/business`. P0 fail-closed 501 adapters remain until an explicit cutover.

## Module map (logical)

See `P1_1_SHARED_MODULE_BOUNDARIES.md` and `registries/domain-entities.json`.

Shared: company/access, moment lifecycle, setup, catalogue, units, parties, locations, finance, taxation, inventory, orders/fulfilment, connected transfers, plans, approvals, activity, media, drafts, analytics, memory/stories.

Industry extensions: distribution/principals; manufacturing production/job work; retail Fast Sell; marketing campaign ops.


## P1.1A ownership & tax refinements

- Stock ownership tags: company-owned, consignment, agency, customer custody (D-02/D-06).
- Retail deferred handover uses reservations without a Retail order module (D-04).
- Tax engine is country-aware with India GST first; amount-only uses explicit incompleteness (D-01/D-25).
- FX: optional multi-currency with immutable manual snapshots (D-10).
