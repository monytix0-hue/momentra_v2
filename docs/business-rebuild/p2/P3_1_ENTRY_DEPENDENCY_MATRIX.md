# WP-P3.1 Journal Entry Dependency Matrix

**Status: PROPOSED — readiness assessment only. Do not implement P3.**

**First eligible package:** `WP-P3.1` — Journal infrastructure (depends on `WP-P2.10`).

## Dependency classification

| Dependency | Class | Notes |
|---|---|---|
| Company / Moment context | READY | P2.3–P2.5 |
| Currency on company | READY | base currency + ISO validation |
| Authorization AUTHZ-EVAL-01 | READY | P2.4 |
| Master data | READY | P2.6 |
| Typed command infrastructure | READY | P2.7 |
| Decimal-safe money primitives | READY | used by approvals/masters |
| Idempotency + TX boundaries | READY | platform + biz mirror |
| Approval lifecycle submit/decide | READY_WITH_CONDITIONS | dims partial (D-12) |
| Audit + events + outbox | READY | P2.8–P2.9 |
| Migration infrastructure | READY | V106–V111 pattern |
| Production workers | READY_WITH_CONDITIONS | still disabled; REL-PROD-HOLD-01 |
| Journal schema scaffolding | READY_WITH_CONDITIONS | may start after checkpoint; no posting until handlers+invariants |
| Financial account representation | DEFERRED | WP-P3.2 |
| Journal balance invariants | DEFERRED until schema+commands exist | enforce in WP-P3.1 acceptance |
| Financial posting commands | BLOCKED until WP-P3.1/3.2 handlers land | fail-closed today |
| Approval-required posting | BLOCKED / READY_WITH_CONDITIONS | amount/currency/action/Moment OK; qty/role/location/risk gated ops blocked |
| Corrections / reversals | DEFERRED | WP-P3.7 |
| Finance visibility | READY_WITH_CONDITIONS | authz bits exist; no ledger data yet |
| Tax evidence | BLOCKED | WP-P3.5 + REL-STAT-01 |
| FX | BLOCKED | WP-P3.6 + REL gates |

## D-12 impact on P3.1

- Journal **scaffolding** (tables, decimal types, command registration stubs, fail-closed posting) can proceed **independently** of deferred approval dimensions.
- Do **not** enable operations that require unavailable qty/role/location/risk controls.
- Do **not** assume every journal operation requires approval.

## Approved→executed

Shared execution boundary may be designed (see proposal). Actual posting remains fail-closed until domain engines exist.

## Recommended safe sequence

1. Architecture/product review of D-12 amendment (parallel, non-blocking for scaffolding)
2. WP-P3.1 journal schema + invariants + non-gated command stubs
3. WP-P3.2 money accounts
4. Wire approval-required posting only for dimensions that exist; keep gated dims fail-closed
5. WP-P3.3+ after accounts/obligations readiness

## Readiness verdict

**Conditional** P3.1 entry review: **READY_WITH_CONDITIONS**.  
**Unconditional** P3 readiness: **not declared**.
