# GLOBAL_SCREEN_STATE_REGISTRY

## Binding authorities
- Master Unified V1.7 Complete HTML (`momentra screens/complete/Momentra_Master_Unified_V1_7_Complete.html`)
- Global App States V1.4 Complete HTML (`momentra screens/complete/Momentra_Global_App_States_V1_4_Complete.html`)
- 191-screen CSV: `docs/audit/a01-a04/screen_registry_191_from_master_v1_7.csv`
- Layer C expansion: `docs/implementation/nxt-01/evidence/layer_c_enumeration.json` (420 rows total; not additive with 191)

## Reconciliation
| Source | Count | Notes |
|---|---|---|
| 191 registry Global categories | **68** | Authentication 11 + Onboarding 12 + App states 32 + Feedback 3 + Settings 9 + Master index 1 |
| Global App States V1.4 `appStates` | **32** | Same 32 as registry App states |
| Layer C rows for Global IDs | **83** | Includes expanded state kinds for those screenIds |
| Layer C total | 420 | Entire master expansion; includes Personal/Group/Business |

Machine extract: `_authority_extract.json`.

## Rule
Do not invent IDs. Locators are design/test IDs (R02 learning), not production route inventory.
