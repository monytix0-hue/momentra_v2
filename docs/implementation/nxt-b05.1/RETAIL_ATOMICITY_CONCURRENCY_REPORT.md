# Retail atomicity and concurrency

| Scenario | Result |
|---|---|
| Same-key replay of handover sale | PASS — one saleDocumentId; stock issued once |
| Competing sales vs limited stock (3 available, two ×2) | PASS — one succeeds, one fails; on-hand ≥0 |
| Quick Sale with handover flag | PASS — 400; stock unchanged |
| Inventory failure rolls back financial sale | PASS — appendInventoryMovement throws inside same TX |
| Independent counter sales different idempotency keys | PASS — not treated as duplicates |

Evidence: `evidence/API_SALE_ISSUE_RECON.txt`
