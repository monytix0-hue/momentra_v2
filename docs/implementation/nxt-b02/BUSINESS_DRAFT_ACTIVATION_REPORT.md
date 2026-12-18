# BUSINESS_DRAFT_ACTIVATION_REPORT — NXT-B02

## Verdict: PARTIAL

Client lifecycle is wired end-to-end. Server confirmation of activation was **NOT_EXECUTED** live (no disposable Postgres/Redis — Docker socket absent).

| Step | Client | Live |
|---|---|---|
| Create draft | Android + iOS → POST setup-drafts | **BLOCKED** |
| Update draft | PATCH setup on Continue / Save | **BLOCKED** |
| Resume draft | Create Moment resume phase from DRAFT moments | **PASS** (UI) |
| Validate required fields | POST setup/validate before activate | **BLOCKED** |
| Review settings | Final stage review summary | **PASS** (UI) |
| Activate Moment | POST activate; wait for momentId | **BLOCKED** |
| Cancel / discard | Local discard confirmation | **PASS** (UI); no invented discard API |
| Duplicate activation prevention | Server expectedVersion + lifecycle | **PASS_CODE_REVIEW** |
| Permission enforcement | Owner/admin Create CTA; server write actor | **PARTIAL** |
| Company / owner association | companyId on all calls | **PASS** (client) |
| Restart / recovery | Resume from listed DRAFT moments | **PARTIAL** (no local datastore beyond list) |

Activation **does not** mark complete until backend returns success (`onActivated` only after activate Result/throw success).
