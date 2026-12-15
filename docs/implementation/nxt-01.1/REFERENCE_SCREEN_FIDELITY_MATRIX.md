# NXT-01.1D — Reference screen fidelity matrix

Classification of each of the 12 NXT-01 reference hosts after correction.

| # | Screen | HTML authority | Android class | iOS class | Evidence |
|---|--------|----------------|---------------|-----------|----------|
| 1 | Splash | Global V1.4 | Partial prototype (canvas + brand bar) | Partial | android/04_splash.png; html/01_* |
| 2 | Onboarding | Master/Global tour | Partial (`OnboardingTourScreen`) | Partial preview | html/02_* |
| 3 | Context switcher | Master V1.7 | Partial → near-full chrome demo | Partial | android/05_context.png |
| 4 | Personal Pulse | Personal V4.5 `pulse=` | **Full prototype composition** (NXT-01.1) | **Full prototype composition** (source) | android/03_personal_pulse*.png; html/04_* |
| 5 | Group Pulse | Group V9 / Community | Design-system / deferred chrome | Same | html/05_* |
| 6 | Business Pulse | Business V6 | Fail-closed panel (correct prod gate) | Same | android/06_business.png |
| 7 | Quick Add hub | Personal V4.5 Add | Partial tile hub | Partial | android/07_quick_add.png; html/07_* |
| 8 | Expense Quick Add | Personal V4.5 | Partial + V129–V132 gate banner | Partial | html/08_* |
| 9 | Nested category sheet | Personal V4.5 | Partial `MomentraFormSheet` | Partial `.sheet` | — |
| 10 | Activity timeline | Personal/Master | Partial list chrome | Partial | html/10_* |
| 11 | Memory | Personal V4.5 | Partial card | Partial | html/11_* |
| 12 | Empty state | Global/Personal | Partial `MomentraAppStatePanel` | Partial | html/12_* |

## Legend

- **Full prototype composition** — section order, widgets, and chrome match HTML structure with PREVIEW_FIXTURE data  
- **Partial** — real surfaces / components but not complete HTML section inventory  
- **Design-system demonstration** — tokens/cards without full screen composition  
- **Placeholder** — unavailable / deferred messaging only  

Business Pulse fail-closed is intentional production safety, not a placeholder for fictitious ledger UI.
