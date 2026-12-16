# DATA_RETENTION_AND_OWNERSHIP_MATRIX

**Package:** NXT-03.2B.2  
**Rule:** Erase only principal-owned personal data named by the deletion contract. Shared records belonging to other users stay.

| Record | Owner | On self deletion | Other users |
|---|---|---|---|
| Profile PII | Principal | Anonymize tombstone | Unaffected |
| Device / push token | Principal | Delete rows | Unaffected |
| Consents | Principal | Withdraw | Unaffected |
| Notification inbox | Principal | Delete principal rows | Unaffected |
| Personal moments | Principal | Mark `DELETED` | Unaffected |
| USER media | Principal | Expire / best-effort delete | Unaffected |
| Personal financial accounts | Principal tombstone | Retain | Unaffected |
| Personal expenses / refunds | Principal tombstone | Retain; selected-account and refund association unchanged | Unaffected |
| Personal Activity | Principal tombstone | Retain command-side rows | Other users' Activity untouched |
| Personal budgets / bills / goals | Principal tombstone | Retain | Unaffected |
| Group membership | Shared moment | Leave | Remaining members keep the Group |
| Group organizer with others | Shared moment | Block until transfer | Unaffected |
| Sole-member Group | Principal-only Group | Mark moment `DELETED` | No other member remains |
| Shared expenses / settlements | Group | Retain | Other participants keep records |
| Shared memories / contributions | Group | Retain | Other participants keep records |
| Company membership | Company | Leave if allowed by existing preflight | Other members keep company graph |
| Company owner/admin with others | Company | Block until transfer | Unaffected |
| Audit / security | Platform | Retain | Unaffected |
| Shared MOMENT/COMPANY media still referenced | Shared | Retain | Unaffected |
| Firebase identity | Client after API success | Client delete; API does not call Firebase Admin | Unaffected |
| Original 498 outbox events | Protected original DB | Untouched | N/A |

Financial records are retained because the locked erased list does not include them, live `eraseMe` does not delete them, and S7 does not require their deletion.
