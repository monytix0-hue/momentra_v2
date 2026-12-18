# COMPANY_SWITCHING_ISOLATION_REPORT

**Phase:** NXT-B01  
**Date:** 2026-12-18

## Verdict

**PASS (client isolation design + unit resolver)** — company switch bumps a generation token and clears scoped state before reload. Live cross-company leakage journeys: see backend/device reports (`NOT_EXECUTED` without isolated stack / A059).

## Isolation mechanism

On company change (`BusinessHost` Android + iOS):

1. `generation += 1`
2. Clear: Moments list, memberships, selected Moment, invite-once code, banners
3. Call `POST /v1/biz/companies/{id}/context`
4. Reload Moments + memberships for the new company only
5. In-flight refresh checks `genAtStart != generation` and **discards** stale results

## Cleared / scoped surfaces (B01)

| Surface | Behavior |
|---|---|
| Selected Business Moment | Cleared |
| Navigation within Business overlays | Closed / reset on switch path |
| Pending company forms | Banner + invite code cleared |
| Memberships / Moments cache | Replaced for selected company |
| Financial / products / parties / locations / accounts / search | Not yet populated in B01 — no cross-leak possible from absent caches |
| Unsaved Quick Add | Locked without Moment; no operational Quick Add without authorized Moment |

## Non-claims

- Silent transaction rewrite into another company — prevented by not opening operational Quick Adds without Moment + company context.
- Production multi-tenant soak tests — not run in this package.
