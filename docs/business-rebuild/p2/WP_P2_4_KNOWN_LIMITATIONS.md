# WP-P2.4 Known Limitations

- `business_moment.access_mode` column not in frozen V107; accessMode supplied to evaluator (fixtures/unit).
- ALLOW_DEV_AUTH synthesizes `dev-local-user` when header absent — HTTP “no auth” cannot be observed under that flag; engine still denies null actors.
- API permission map lists AssignRole with PERM-GOV-COMPANY-READ; runtime enforces MEMBER-WRITE + delegation (stronger, governance-aligned).
