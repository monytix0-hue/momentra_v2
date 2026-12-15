# NXT-00 — Implementation roadmap (post-review)

**NXT-00 does not start screen implementation.** This roadmap sequences work **after** review approval.

---

## Preconditions (must clear before NXT-01)

1. **Worktree isolation** — do not code on dirty `business-v4-clean` WT (~3669 porcelain).  
2. **Host authority** — decide whether NXT continues from main NR01 shell (`0.1.0-nr01`, 18 kt) or transplants NR03 Next hosts (`0.3.0-nr03`, 48 kt / 27 swift).  
3. **Git tip** — prefer base that includes PMA01 (`692a7f75`) so V129–V132 + Personal APIs exist.  
4. **Identifiers** — resolve Android `com.example.momentra` vs `resolvingpoint.momentra.next`; iOS bundle collision with legacy.  
5. **Product holds** — Business remains fail-closed until P1.1 approvals; no inventing designs.

---

## Suggested phase order

| Phase | Focus | Design authority | Backend dependency | Exit |
|-------|-------|------------------|--------------------|------|
| **NXT-01** | Auth + onboarding + shell chrome parity | Master V1.7 + Global V1.4 | Firebase + `/v1/me` | Sign-in, bootstrap fail, context switch, bottom nav on both platforms |
| **NXT-02** | Global settings / app states / F05 recovery | Global V1.4 + F05 pack | Bootstrap flags | Mapped app-state catalogue; retry/offline |
| **NXT-03** | Personal Pulse / Moments / empty / first-use | Personal V4.5 | `/v1/personal` reads | Empty kits + live empty 200 |
| **NXT-04** | Personal Quick Adds + Money (PMA scope) | Personal V4.5 + PMA93 | Requires **V129–V132** | LIVE-DATA-01 held; disposable DB only |
| **NXT-05** | Personal Life / Memory / Activity | Personal V4.5 | Personal projections | Null Life score never → 0 |
| **NXT-06** | Group Moments + invites `/j/` | Group V9.0 | `/v1/group` | Invite redeem distinct from `/c/` |
| **NXT-07** | Community roles / shared surfaces | Community V2.3 | Group + community APIs | Contract DOCX acceptance |
| **NXT-08** | Business unavailable + gated enable path | Business V6 | Fail-closed `/v1/biz` | No enable without product + runtime flag |
| **NXT-09** | Sheets library, a11y, l10n, visual evidence | All | — | Screenshot triplets; Mac for iOS |

Prior NR numbering (NR02 catalogue, NR03 global) maps conceptually onto NXT-01–02 if NR03 hosts are adopted.

---

## Screen-volume guidance (from 191 registry)

| Context | ~IDs | Early NXT treatment |
|---------|------|---------------------|
| Global (auth, onboarding, settings, app states, feedback) | ~67 | NXT-01–02 |
| Personal | ~18 (+ record/first-use) | NXT-03–05 |
| Group (+ community, invitations, record/empty) | ~90 | NXT-06–07 |
| Business empty/setup catalogue | ~15 | NXT-08 unavailable / later |
| Master index | 1 | Reviewer-only — never ship |

Exact rows: `SCREEN_IMPLEMENTATION_REGISTRY.md`.

---

## Parallel track (non-blocking for NXT-01)

- Reconcile OpenAPI ↔ Next DTOs  
- Import fonts/illustrations when design supplies  
- Disposable DB CI for Personal/Group suites  
- Keep legacy apps untouched for production fallback  

---

## Explicit anti-patterns

- Blind cherry-pick of FC01–PMA01 into dirty main  
- Claiming iOS visual parity from Linux  
- Enabling `BIZ_V1_RUNTIME` to clear matrix cells  
- WebView HTML as production UI  
- Counting 191 design IDs as 191 Nav routes  
