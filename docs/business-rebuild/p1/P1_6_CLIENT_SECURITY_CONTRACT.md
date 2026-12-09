# P1.6 Client Security Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Client obligations

| Topic | Rule |
|---|---|
| Token storage | Platform secure storage; refresh handled by Firebase SDK |
| Company switch | Drop cached widgets, drilldowns, and media URLs for prior company |
| hideBalances | UX-only |
| App lock | Local PIN/biometric — does not satisfy server permission |
| Role display | Informational; server revalidates every write |

Parity expected between iOS and Android shells when implemented.
