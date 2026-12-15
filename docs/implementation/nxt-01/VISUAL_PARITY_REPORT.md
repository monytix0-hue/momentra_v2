# NXT-01G — Visual parity report

Visual and functional gates tracked separately. HTML is authority.

## HTML evidence (executed)

| Capture | Path |
|---------|------|
| Master V1.7 @ 390×844 | `evidence/visual/html/master_390x844.png` |
| Global V1.4 | `…/global_390x844.png` |
| Personal V4.5 | `…/personal_390x844.png` |
| Business V6 | `…/business_390x844.png` |
| Group/Community | `…/group_community_390x844.png` |
| Manifest | `…/capture_manifest.json` (Chrome via puppeteer-core) |

## Android evidence (executed)

| Screen | Path | Notes |
|--------|------|-------|
| Sign-in | `android/01_signin.png` | Canvas + Global orange CTA; DS buttons (no Material default fill) |
| Reference index | `02_reference_index.png` | DEBUG entry from sign-in |
| Splash | `03_ref_splash.png` | Canvas + orange bar |
| Context switcher | `04_ref_context.png` | Context fills |
| Personal Pulse | `05_ref_personal_pulse.png` | Explicit PREVIEW_FIXTURE |
| Business Pulse | `06_ref_business_pulse.png` | FAIL_CLOSED copy — no fictitious ledger |

## iOS evidence

**NOT_EXECUTED** — no macOS/simulator screenshots.

## Acceptance (honest)

| Gate | Android | iOS |
|------|---------|-----|
| Reference chrome vs tokens | PASS WITH GAPS (layout chrome; not full Personal Pulse widget fidelity vs HTML yet) | NOT_EXECUTED |
| Full 12-screen pixel parity vs HTML | PASS WITH GAPS | NOT_EXECUTED |
| Functional production data | N/A — fixtures labeled | N/A |

Do **not** claim visual parity PASS for full Pulse widget composition — HTML shows wallet/movement/recovery cards; Android reference is DS validation chrome with PREVIEW_FIXTURE labels.
