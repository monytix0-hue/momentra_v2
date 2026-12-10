# WP-P2.8 Known Limitations

1. **Approved ≠ executed.** Approving a request does not run the original domain command; engines that consume APPROVED requests are deferred.
2. **Policy dims.** Frozen columns cover action/currency/amount/moment/effective window. Quantity/UOM/role/location/risk dims remain deferred.
3. **Amount discovery.** Gateway gate reads `defaultPrice`/`amount` from the command envelope; commands without amount fields only match always-required or NO_POLICY paths.
4. **List policies authz.** Listing policies requires `PERM-GOV-SETTINGS-WRITE` (governance writers), not a separate read-only approval-policy permission.
5. **Working tree noise.** Unrelated apk/iOS changes may exist in the same branch; they are outside WP-P2.8 inventory.
6. **No checkpoint tag yet.** Implement-only; WP-P2.8-C commit/tag requires separate authorization.
