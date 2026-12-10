# WP-P2.4 Moment Access Policy Report

Modes: COMPANY | RESTRICTED (PRIV-MOMENT-ACCESS-01).

RESTRICTED without grant: Deny for non-privileged.
Owner/Admin without grant: Allow access-gate with `privilegedBypassUsed` + audit reason `RESTRICTED_MOMENT_OWNER_ADMIN_BYPASS`.
Bypass does not override capability/action/location/financial/approval checks.

Moment create/activation: not exposed (WP-P2.5).
