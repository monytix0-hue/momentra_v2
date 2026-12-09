# P1.7 Command Traceability Matrix

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7 design-only — unified traceability, QA plan, implementation readiness; `runtimeTestsExecuted=0`.

## Summary

| Metric | Count |
|---|---:|
| Total | 131 |
| Persistent | 130 |
| UI-only | 1 |
| Table-mapped | 131 |

Every persistent command requires explicit financial/inventory/tax/audit/event classification at implementation; design rows currently mark effect classifications as pending runtime binding while preserving contract IDs.

| Command | Kind | Persistent | Status | Authz |
|---|---|---|---|---|
| CreateCompany | canonical | Y | COVERED | REQUIRED |
| UpdateCompanySettings | canonical | Y | COVERED | REQUIRED |
| InviteCompanyMember | canonical | Y | COVERED | REQUIRED |
| RedeemCompanyInvite | canonical | Y | COVERED | REQUIRED |
| AssignMomentRole | canonical | Y | COVERED | REQUIRED |
| ConfigureApprovalPolicy | canonical | Y | COVERED | REQUIRED |
| RevokeAccess | canonical | Y | COVERED | REQUIRED |
| CreateMomentSetupDraft | draft | Y | COVERED | REQUIRED |
| UpdateMomentSetup | draft | Y | COVERED | REQUIRED |
| ConfigureMomentCapabilities | canonical | Y | COVERED | REQUIRED |
| ActivateMoment | canonical | Y | COVERED | REQUIRED |
| UpdateAuthorizedMomentSettings | canonical | Y | COVERED | REQUIRED |
| CloseMoment | canonical | Y | COVERED | REQUIRED |
| ArchiveMoment | canonical | Y | COVERED | REQUIRED |
| ReopenMoment | canonical | Y | COVERED | REQUIRED |
| CreateProduct | canonical | Y | COVERED | REQUIRED |
| UpdateProduct | canonical | Y | COVERED | REQUIRED |
| CreateMaterial | canonical | Y | COVERED | REQUIRED |
| CreateCategory | canonical | Y | COVERED | REQUIRED |
| CreateSubcategory | canonical | Y | COVERED | REQUIRED |
| CreateUnitConversion | canonical | Y | COVERED | REQUIRED |
| CreateCustomer | canonical | Y | COVERED | REQUIRED |
| CreateBuyer | canonical | Y | COVERED | REQUIRED |
| CreateSupplier | canonical | Y | COVERED | REQUIRED |
| CreatePrincipal | canonical | Y | COVERED | REQUIRED |
| CreateJobWorker | canonical | Y | COVERED | REQUIRED |
| CreateLocation | canonical | Y | COVERED | REQUIRED |
| CreateChannel | canonical | Y | COVERED | REQUIRED |
| CreateMachine | canonical | Y | COVERED | REQUIRED |
| CreateBomRecipe | canonical | Y | COVERED | REQUIRED |
| ReviseBomRecipe | canonical | Y | COVERED | REQUIRED |
| RecordSale | canonical | Y | COVERED | REQUIRED |
| RecordPurchase | canonical | Y | COVERED | REQUIRED |
| RecordExpense | canonical | Y | COVERED | REQUIRED |
| CollectMoney | canonical | Y | COVERED | REQUIRED |
| PaySomeone | canonical | Y | COVERED | REQUIRED |
| RecordCustomerAdvance | canonical | Y | COVERED | REQUIRED |
| AllocateAdvance | canonical | Y | COVERED | REQUIRED |
| RecordOpeningReceivable | canonical | Y | COVERED | REQUIRED |
| RecordOpeningPayable | canonical | Y | COVERED | REQUIRED |

*Showing 40 of 131 — full data in `registries/p17/`.*
