# BUSINESS_NATIVE_SCREEN_COVERAGE_MATRIX

**Phase:** NXT-B01 — update relative to NXT-B00 registry (do not duplicate full registry).

| Screen / surface | Pack reference | Android | iOS | Backend | Status |
|---|---|---|---|---|---|
| Business entry loading | app_states_v2 | BusinessHost | BusinessHost | foundation/list | **IMPLEMENTED** |
| Runtime unavailable | app_states_v2 | Status panel | Status panel | gate | **IMPLEMENTED** |
| Recoverable / unauthorized / offline / session | app_states_v2 | Status panel | Status panel | errors | **IMPLEMENTED** |
| No company empty | empty_states_v3 | EmptyHost | EmptyHost | list empty | **IMPLEMENTED** |
| Create company | company_workspace_v1 | WorkspaceCreateSheet | WorkspaceCreateSheet | POST companies | **IMPLEMENTED** |
| Join by invite code | company_workspace / account | WorkspaceJoinSheet | WorkspaceJoinSheet | accept invite | **IMPLEMENTED** |
| Company switcher | company_workspace_v1 | SwitcherSheet | SwitcherSheet | list + context | **IMPLEMENTED** |
| Company overview / dashboard | company_workspace_v1 | Overview | Overview | moments list | **IMPLEMENTED** (no invented KPIs) |
| No-Moment empty | empty_states_v3 | EmptyHost forced | EmptyHost forced | moments empty | **IMPLEMENTED** |
| Company settings (profile/members/invite) | account_app_management | SettingsSheet | SettingsSheet | settings/memberships/invites | **PARTIAL** |
| Tax / ownership / regional prefs editors | company settings pack | Gated copy | Gated copy | partial | **GATED** |
| QR invite camera | pack | — | — | invite path | **NOT_IN_B01** |
| Create Business Moment guided setup | create_moment_v1 | CreateMomentHost + GuidedSetupHost (NXT-B02) | CreateMoment + GuidedSetup (NXT-B02) | setup-drafts/validate/activate | **SEE NXT-B02** |
| Industry hubs / operational Quick Adds | unified_v6 | Locked without Moment | Locked | — | **OUT OF SCOPE B01** |
| Personal / Group shells | — | Unchanged | Unchanged | — | **REGRESSION PRESERVED** |

## Shell chrome (Unified Obsidian)

Personal / Group / Business context switcher, logo, Pulse / Moments / Add / Life / Memory remain in `RootShell`. Business Add without Moment routes to Create Moment empty contract (locked operational adds).
