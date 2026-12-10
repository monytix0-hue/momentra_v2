# WP-P2.4 Company Scope Enforcement

- Resource `companyId` must match request company scope.
- Membership-filtered lists; unauthorized get/context → 404 mask.
- AssignRole/invite/revoke require company membership + locks.
- Cross-company role assignment → 404.
