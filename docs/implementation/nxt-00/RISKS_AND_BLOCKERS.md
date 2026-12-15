# NXT-00 — Risks and blockers

**Verdict linkage:** NXT-00 audit = **PASS WITH GAPS**. Several gaps **block NXT-01** until review decides.

---

## Blockers (must resolve before NXT-01 coding)

| ID | Blocker | Evidence | Suggested resolution |
|----|---------|----------|----------------------|
| B1 | Dirty main working tree | ≈3669 porcelain; legacy `apk/`/`momentra/` churn | New/clean worktree; never invent inventory from WT |
| B2 | Next host authority split | Main: 18 kt / 15 swift / `0.1.0-nr01` / `com.example.momentra`; NR worktree: 48 kt / 27 swift / `0.3.0-nr03` / `resolvingpoint.momentra.next` | Pick one authority and transplant; do not dual-maintain |
| B3 | V129–V132 missing on HEAD | `MIGRATION_ORDER.txt` ends V128; SQL only on PMA tip `692a7f75` | Rebase/transplant onto PMA01 before Personal money/profile slices |
| B4 | PMA tip 19 commits ahead | `git rev-list --count 227f4769..692a7f75` = 19 | Prefer coding base ≥ `692a7f75` for Personal |
| B5 | iOS device/Xcode on Linux | NR03 `NOT_EXECUTED_on_linux_host` | Mac evidence gate for iOS visual; do not claim parity |
| B6 | Product decisions (Business) | P1.1 register still open (learning) | Keep Business fail-closed; no invented Business UX |

---

## High risks (monitor)

| ID | Risk | Impact | Mitigation |
|----|------|--------|------------|
| R1 | iOS bundle `resolvingpoint.momentra` collides with legacy | Side-by-side install / Firebase confusion | Distinct Next bundle id (mirror Android `.next`) |
| R2 | Android applicationId drift | GSI SHA / Firebase app mismatch | Align with registered Firebase Android app (`4d1530db…` on NR03) |
| R3 | Calling retired Business paths | 501 / broken UX | Client allowlist; R03 tests |
| R4 | LIVE-DATA violations | Fake zeros / catalogue fills | F05 + PMA LIVE-DATA-01 in acceptance |
| R5 | Treating 191 IDs as routes | Scope explosion | R02 locator rule |
| R6 | Migrating production for V129–V132 | Data risk | Disposable DB only until approved |
| R7 | Fonts/Lottie absent | Visual gap vs HTML | Explicit asset import ticket; no invented assets |
| R8 | OpenAPI vs Master DOCX drift | Wrong client contracts | OpenAPI + runtime win for wire; DOCX for product intent |
| R9 | NR docs vs NXT docs dual packs | Confusion | NXT-00 cites NR; does not delete NR |

---

## Non-blockers (documented gaps only)

| Item | Status |
|------|--------|
| Design authorities V1.7 / V1.4 / V4.5 / V9.0 / V2.3 / V6 | Present; hashes verified |
| 191 registry | Verified unique |
| Auth + `/v1/me` on baseline | Sufficient to start NXT-01 **after** B1–B2 |
| Group `/j/` vs company `/c/` | Known; hold discipline |
| V103 gate | Intact — do not run |

---

## Stop line

**Do not start NXT-01** until review acknowledges B1–B6 disposition (accept risk, defer, or fix).  
NXT-00 itself is complete as an evidence pack under `docs/implementation/nxt-00/`.
