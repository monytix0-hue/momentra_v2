# WP-P2.8 Deferred Functionality

| Item | Reason |
|---|---|
| ApproveStockRequest | Inventory engine not in WP-P2.8 |
| ApproveOrReleaseProductionPlan | Manufacturing engine not in WP-P2.8 |
| SubmitCreativeForApproval / DecideCreativeApproval | Campaign creative engine not in WP-P2.8 |
| Auto-execution of approved domain command | Requires domain engines + revalidation semantics beyond lifecycle |
| Extra D-12 columns (qty, UOM, role, location, risk) | Not present on frozen `approval_threshold_rule` |
| FX conversion / multi-currency threshold matching | Explicitly forbidden |
| Workers / projection materialization | Not activated |
| Client approval UI | Out of package |
| WP-P2.9+ packages | Not authorized |
