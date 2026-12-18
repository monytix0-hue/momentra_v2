# Connected Moments — Acceptance Report (NXT-B08)

## Contract scope

Source: `momentra_connected_moments_v1.html` + Business V6 Master Architecture Contract.

Approved executable relationship surface in verified backend: **`biz.stock_transfer`** rows with both source and destination Moments authorized for the caller.

Generic Moment-to-Moment link / unlink / archive relationship table is **not** in schema — see `CONSOLIDATED_SCHEMA_COMMAND_APPROVAL_PACKAGE.md`.

## Verified behavior

| Check | Result |
|---|---|
| Authorized source Moment required | PASS — inaccessible Moments omitted |
| Authorized destination Moment required | PASS |
| Company boundary | PASS — query scoped by `companyId` membership |
| Relationship type | PASS — `STOCK_TRANSFER` only for implemented edges |
| Source record identity | PASS — `stockTransferId`, qty, uom, status |
| Related transaction / activity | PASS — transfer row is the activity |
| Navigation to connected records | PARTIAL — API returns Moment ids; native host lists edges |
| Relationship history | PARTIAL — transfer history via existing inventory paths |
| Unlink / archive | BLOCKED — no unlink command without schema |

## Non-effects (required)

- Connecting Moments does **not** post financial or inventory effects beyond the original transfer command.
- No duplicated transactions across connected Moments (edge is the transfer itself).
- No disclosure of Moments the user cannot access (journey G / L).

## Journey A

`tests/biz-nxt-b08-shared-modules-journeys.test.ts` — Journey A: creates authorized transfer edge; verifies listing; verifies non-member cannot see edge. **PASS**
