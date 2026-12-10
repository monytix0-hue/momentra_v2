# AMD-INT-001 — Architecture Supplement

**Amendment ID:** AMD-INT-001  
**Purpose:** Close shared Finance–Inventory engine gaps under seven approved DEC-INT-* decisions.  
**Canonical work packages:** Original 64 preserved. C0–C8 are **execution batches**, not new WP IDs.

## Scope

| In scope | Out of scope |
|----------|--------------|
| C0 architecture integrity + supplement | P5–P11 industry packs |
| C1 existing approved contract completion | Statutory compliance certification |
| C2 acquisition accounting (GRNI/IBR/price) | Production workflows (P7) |
| C3 inventory gain/loss | Push / deploy / production activation |
| C4 restricted EXPENSE_CLEARING + P4/P7 split | New public commands without registry authority |
| C5 CorrectPhysicalMovement | Weakening nine release gates |
| C6 DEC-FIN-OVERPAY-01 completion | |
| C7 statutory isolation (fail-closed) | |
| C8 combined P3.8/P4.9 integrity gate | |

## Engine principles

1. One shared finance engine; one shared inventory engine.  
2. Each financial/physical effect has exactly one authoritative source.  
3. Atomic `runCommand` boundary: domain + stock + FIFO + journal + approval + idempotency + audit + event + outbox.  
4. Fail closed when authority, evidence, or statutory contract incomplete.  
5. Mandatory acceptance requires PostgreSQL domain fixtures — not docs or test counts.

## Source authority chain

Freeze `c85b4cda` → AMD-D12-001 → AMD-FIN-001 → AMD-FIN-002 → AMD-INV-001 (`018206a5`) → this supplement.

## Batch map (not WPs)

C0 architecture → C1 existing contracts → C2 acquisition → C3 adjustments → C4 production-cost infra → C5 physical corrections → C6 combined settlement → C7 statutory isolation → C8 integrity gate.
