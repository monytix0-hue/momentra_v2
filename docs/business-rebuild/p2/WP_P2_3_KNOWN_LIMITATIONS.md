# WP-P2.3 Known Limitations

- Full OpenAPI field matrices for company payloads remain sparse in freeze; runtime fields limited to V107 columns + bounded `settings_json`.
- Invitation email/phone binding not in V107 — code/QR style only.
- Membership suspension from P1.6 SM not stored (DB check: ACTIVE/INVITED/REVOKED).
- Role codes are foundation strings (`OWNER`/`ADMIN`/`MEMBER`); template permission expansion is WP-P2.4.
- `POST .../context` is revalidation only — no durable session company sticky store.
- Outbox events are written; Business workers remain inactive.
