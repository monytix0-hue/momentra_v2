# NXT-01F — Reference screen implementation report

## Entry points

| Platform | How |
|----------|-----|
| Android | DEBUG: Sign-in → **NXT-01 references (DEBUG · PREVIEW_FIXTURE)**; also Personal shell New → Open NXT-01 references |
| iOS | DEBUG: Sign-in button (source); Personal New → Open NXT-01 references |

## Progress

| # | Screen | Android | iOS | Device shot |
|---|--------|---------|-----|-------------|
| 1 | Splash | Implemented | Implemented | Yes |
| 2 | Onboarding | `OnboardingTourScreen` | Preview chrome | — |
| 3 | Context switcher | Implemented | Implemented | Yes |
| 4 | Personal Pulse | Preview chrome | Preview chrome | Yes |
| 5 | Group Pulse | Preview chrome | Preview chrome | — |
| 6 | Business Pulse | Fail-closed | Fail-closed | Yes |
| 7–12 | QA hub / expense / nested / activity / memory / empty | Implemented in host | Implemented in host | Partial |

Fixtures never presented as production data (`PREVIEW_FIXTURE` / `FAIL_CLOSED` labels).

## Fidelity gap (explicit)

HTML Personal Pulse includes illustrated Money/Movement/Recovery/Coming Up widgets. NXT-01 reference validates tokens/cards/theme; full widget composition is next-slice work (not claimed COMPLETE).
