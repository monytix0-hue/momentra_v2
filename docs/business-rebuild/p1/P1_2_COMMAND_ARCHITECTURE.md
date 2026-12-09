# P1.2 Command Architecture

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**Status:** Design contract — not registered as active runtime commands.  
**Platform:** `runCommand` (`backend/typescript/src/platform/transaction/run-command.ts`) + Zod `parseBody` + Firebase `RequestContext` + outbox.

## Logical layers

1. UI surface/action mapping (`surface-command-map.json`)
2. Typed command envelope (discriminated `commandType`)
3. Moment capability validation
4. Authorization and scope validation (company/Moment independently authorized; actor from auth context only)
5. Payload and conditional-field validation (Zod)
6. Source eligibility validation
7. Domain state transition
8. Shared posting service orchestration (one finance engine, one inventory engine)
9. Atomic persistence boundary (`withTransaction` + idempotency)
10. Audit and event emission (`insertDomainEventAndOutbox` same TX)
11. Authoritative command response (`commandEnvelope`)
12. Projection invalidation hints

## Command kinds

| Kind | Count | Role |
|---|---:|---|
| canonical | 110 | Durable domain writes |
| orchestration | 1 | Multi-record TX (e.g. FastSellCheckout) |
| draft | 7 | Non-posted drafts |
| approval | 8 | Maker-checker (submit is not post) |
| correction | 4 | Append-only reversal/replacement |
| ui_only | 1 | Forbidden-path documentation |

**Total commands:** 131

## Distinctions

- Screens with different labels share one canonical command plus mode (quick/itemized/fast).
- HTML/Figma IDs are provenance only — never API identifiers.
- Proposed names are contracts, not existing `modules/business` symbols (module remains deleted / 501).
- Money: decimal strings / numeric types — no IEEE float.

## Shared engines

Finance posting, inventory posting, tax snapshots, authorization, and analytics invalidation are shared across Moment types. Industry packs call shared services; they do not fork ledgers.
