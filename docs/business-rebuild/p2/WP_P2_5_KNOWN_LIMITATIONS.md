# WP-P2.5 Known Limitations

1. Setup configuration is typed at Zod boundary for identity fields; industry-specific nested setup matrices remain draft JSON until later packages bind full P1.3 schemas.
2. Capability configure may persist deferred capability codes as configured-but-not-executable; clients must not treat configuration as runtime readiness.
3. Grant management APIs are not exposed; restricted access relies on existing `moment_grant` rows + Owner/Admin bypass.
4. Archive from REOPENED is intentionally unavailable (frozen MomentLifecycle transitions).
5. Personal/Group retain 3 historical FAIL signatures unrelated to Business V1.
