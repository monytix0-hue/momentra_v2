# CARRY_FORWARD_DEFECT_REGISTER

**Package:** NXT-03.2C  
**Checkpoint:** `eb0fc76f`  
**Rule:** migration history stays unchanged. Test assertions stay unchanged.

These defects remain open after NXT-03.2B.1 and are carried into worker recovery without a silent fix.

| ID | Defect | Why it stays open | Next workstream |
|---|---|---|---|
| CF-01 | S7 `DELETE /me` returns 500 | Erasure writes `platform.user_device.push_token = NULL` while V033 defines `push_token TEXT NOT NULL`. GET/PATCH `/v1/me` already work on V129. | NXT-03.2B.2 account deletion repair |
| CF-02 | Migrator does not re-hash already ledgered migrations | `runMigrationFile` skips by basename after `isApplied`. Checksums are recorded at apply time. Independent file-vs-ledger comparison remains the verification method. | Later migrator contract, if approved |
| CF-03 | Dirty V133 remains outside the approved checkpoint | V133 is untracked Group packing SQL. Checkpoint order ends at V130. | Separate Group packing approval |
| CF-04 | Historical S1 Life Operations 409 | Second Personal Life Operations create returns `You already have an active Life Operations moment.` Test still expects 201. | Historical Personal contract review |
| CF-05 | Historical S2 Life score `null !== 0` | Empty Life DTO is honest `null`. Test still expects `0`. | Historical Personal contract review |
| CF-06 | Bills product completeness remains unverified | V130 provides `personal.bill` schema. Mounted routes and the 03.2 suite are not a product-complete bills/budgets claim. | Separate application workstream |

## Explicitly not done here

- No historical SQL rewrite
- No S1 / S2 assertion change
- No account-deletion repair
- No V133 inclusion
- No bills completeness claim
