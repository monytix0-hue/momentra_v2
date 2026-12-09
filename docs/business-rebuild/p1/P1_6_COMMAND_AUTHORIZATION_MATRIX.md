# P1.6 Command Authorization Matrix

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Coverage

| Metric | Value |
|---|---|
| Persistent commands | 130 |
| UI-only | 1 |
| Typed envelope | `POST /v1/biz/commands` (+ `/api/v1/biz` alias) |

## By owning module

| owningModule | commands |
|---|---|
| finance | 20 |
| manufacturing_production | 17 |
| marketing_campaigns | 13 |
| inventory | 11 |
| orders_fulfilment | 10 |
| catalogue_categories | 9 |
| company_access | 6 |
| connected_moments_transfers | 6 |
| approvals | 5 |
| guided_setup | 5 |
| parties_relationships | 5 |
| memory_stories | 5 |
| moment_lifecycle | 3 |
| plans_targets | 3 |
| activity_evidence | 3 |
| drafts | 3 |
| taxation | 2 |
| media_attachments | 2 |
| units_conversions | 1 |
| locations | 1 |

## Sample mappings (40 of 131)

| commandId | kind | decision | permissions (prefix) |
|---|---|---|---|
| CreateCompany | canonical | Allow | PERM-AUTH-SESSION,PERM-GOV-OWNER |
| UpdateCompanySettings | canonical | Allow | PERM-AUTH-SESSION,PERM-GOV-OWNER |
| InviteCompanyMember | canonical | Allow | PERM-AUTH-SESSION,PERM-GOV-OWNER |
| RedeemCompanyInvite | canonical | Allow | PERM-AUTH-SESSION |
| AssignMomentRole | canonical | Allow | PERM-AUTH-SESSION,PERM-GOV-OWNER |
| ConfigureApprovalPolicy | canonical | Allow | PERM-AUTH-SESSION,PERM-GOV-OWNER |
| RevokeAccess | canonical | Allow | PERM-AUTH-SESSION,PERM-GOV-OWNER |
| CreateMomentSetupDraft | draft | Allow | PERM-AUTH-SESSION,PERM-GOV-OWNER |
| UpdateMomentSetup | draft | Allow | PERM-AUTH-SESSION,PERM-GOV-OWNER |
| ConfigureMomentCapabilities | canonical | Allow | PERM-AUTH-SESSION,PERM-GOV-OWNER |
| ActivateMoment | canonical | Allow | PERM-AUTH-SESSION,PERM-GOV-OWNER |
| UpdateAuthorizedMomentSettings | canonical | Allow | PERM-AUTH-SESSION,PERM-GOV-OWNER |
| CloseMoment | canonical | Allow | PERM-AUTH-SESSION,PERM-GOV-OWNER |
| ArchiveMoment | canonical | Allow | PERM-AUTH-SESSION,PERM-GOV-OWNER |
| ReopenMoment | canonical | Allow | PERM-AUTH-SESSION,PERM-GOV-OWNER |
| CreateProduct | canonical | Allow | PERM-AUTH-SESSION,PERM-MASTER-WRITE |
| UpdateProduct | canonical | Allow | PERM-AUTH-SESSION,PERM-MASTER-WRITE |
| CreateMaterial | canonical | Allow | PERM-AUTH-SESSION,PERM-MASTER-WRITE |
| CreateCategory | canonical | Allow | PERM-AUTH-SESSION,PERM-MASTER-WRITE |
| CreateSubcategory | canonical | Allow | PERM-AUTH-SESSION,PERM-MASTER-WRITE |
| CreateUnitConversion | canonical | Allow | PERM-AUTH-SESSION,PERM-MASTER-WRITE |
| CreateCustomer | canonical | Allow | PERM-AUTH-SESSION,PERM-MASTER-WRITE |
| CreateBuyer | canonical | Allow | PERM-AUTH-SESSION,PERM-MASTER-WRITE |
| CreateSupplier | canonical | Allow | PERM-AUTH-SESSION,PERM-MASTER-WRITE |
| CreatePrincipal | canonical | Allow | PERM-AUTH-SESSION,PERM-MASTER-WRITE |
| CreateJobWorker | canonical | Allow | PERM-AUTH-SESSION,PERM-MASTER-WRITE |
| CreateLocation | canonical | Allow | PERM-AUTH-SESSION,PERM-MASTER-WRITE |
| CreateChannel | canonical | Allow | PERM-AUTH-SESSION,PERM-MASTER-WRITE |
| CreateMachine | canonical | Allow | PERM-AUTH-SESSION,PERM-MASTER-WRITE |
| CreateBomRecipe | canonical | Allow | PERM-AUTH-SESSION,PERM-MASTER-WRITE |
| ReviseBomRecipe | canonical | Allow | PERM-AUTH-SESSION,PERM-MASTER-WRITE |
| RecordSale | canonical | Allow | PERM-AUTH-SESSION,PERM-COMM-SALE-WRITE |
| RecordPurchase | canonical | Allow | PERM-AUTH-SESSION,PERM-COMM-PURCHASE-WRITE |
| RecordExpense | canonical | Allow | PERM-AUTH-SESSION,PERM-COMM-EXPENSE-WRITE |
| CollectMoney | canonical | Allow | PERM-AUTH-SESSION,PERM-FIN-POST |
| PaySomeone | canonical | Allow | PERM-AUTH-SESSION,PERM-FIN-POST |
| RecordCustomerAdvance | canonical | Allow | PERM-AUTH-SESSION,PERM-FIN-POST |
| AllocateAdvance | canonical | Allow | PERM-AUTH-SESSION,PERM-FIN-POST |
| RecordOpeningReceivable | canonical | Allow | PERM-AUTH-SESSION,PERM-FIN-POST |
| RecordOpeningPayable | canonical | Allow | PERM-AUTH-SESSION,PERM-FIN-POST |

*Full matrix:* `registries/p16/command-permission-map.json`
