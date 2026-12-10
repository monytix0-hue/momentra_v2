# WP-P2.5-C Verification Report

## Anchors
| Anchor | Expected | Actual |
|---|---|---|
| Branch | business-v4-clean | PASS |
| P0 | 7063dff8… | PASS |
| Freeze | c85b4cda… / business-v1-architecture-freeze | PASS |
| Manifest self / raw | fc5bc9b6… / 7ae0b8bd… | PASS |
| P2.1–P2.3 | 55ed1234… / 5138412c… / d3c54a65… | PASS |
| P2.4 | 698585ea… / business-v1-p2-4-complete | PASS |

## REOPENED state resolution (frozen state-machines.json)
| Question | Resolution |
|---|---|
| Persistent state? | **Yes** — listed in MomentLifecycle states |
| Equivalent to ACTIVE? | **Operationally similar for settings only**; not lifecycle-equivalent |
| Transitions from REOPENED? | **None** in frozen registry |
| Can close again? | **No** |
| Can archive? | **No** |
| ARCHIVED terminal? | **Yes** — no outbound transitions |
| Commands in REOPENED | UpdateAuthorizedMomentSettings allowed; lifecycle Close/Archive/Reopen rejected |
| Note | domain-entities illustrative string uses COMPLETED; **state-machines.json is authoritative** (CLOSED) |

## Corrections in C
1. Transaction-time membership `FOR UPDATE` revalidation in `assertMomentWriteActor` (revocation race).
2. Additional acceptance: REOPENED/ARCHIVED rules, revoke-vs-activate, available-actions advertising, V108 repeatability.

## Results
| Suite | Result |
|---|---|
| WP-P2.5 lifecycle | **19 PASS / 0 FAIL** |
| Combined Business | **79 PASS / 0 FAIL** |
| Personal/Group 50 | **47 PASS / 3 historical FAIL / 0 SKIP** |
| Typecheck / build | PASS |
| Lint | N/A (no npm lint script) |
| V103 | 0 |
| Remote DB | 0 |

### birth_year reconciliation
Disposable DB may lack `birth_year` on identity tables used by `GET /v1/me`. Classified as **environment limitation**, not a Personal/Group domain regression introduced by WP-P2.5. Unrelated Personal functionality not modified.

### Missing-vitest files
`personal-family-precision-contracts.test.ts`, `personal-moment-family.test.ts` — environment limitation (MODULE_NOT_FOUND vitest); separately classified.
