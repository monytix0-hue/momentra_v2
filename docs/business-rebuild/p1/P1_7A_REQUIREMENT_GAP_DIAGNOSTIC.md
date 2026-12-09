# P1.7A Requirement Gap Diagnostic

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A read-only pre-closure diagnostic — no policy changes, no runtime, no migrations, `runtimeTestsExecuted=0`.

## Status reconciliation (all 230)

| Status | Count |
|---|---|
| CONTRACT_GAP | 20 |
| COVERED | 204 |
| NOT_APPLICABLE | 1 |
| PARTIALLY_COVERED | 5 |

**Sum:** 230 (mutually exclusive; denominator includes all unresolved).

### “Unclassified” / 229 vs 230

The P1.7 exit metrics table listed COVERED (204) + PARTIAL (5) + CONTRACT_GAP (20) = **229** and omitted **NOT_APPLICABLE**.

| Field | Value |
|---|---|
| Requirement ID | `REQ-SRC-RTL-NOORD` |
| Title | No new orders/PO; historic recovery via D-03 |
| Actual status | **NOT_APPLICABLE** |
| Explanation | P1.7 exit metrics table listed COVERED+PARTIAL+CONTRACT_GAP (229) and omitted NOT_APPLICABLE; registry already classified all 230. |

## 20 CONTRACT_GAP requirements

### `REQ-SRC-TD-QA` — Quick Add contracts

| Field | Value |
|---|---|
| Source | Trading V5.1 §3 |
| Moment types | TRADING_DISTRIBUTION |
| Kind | command |
| Gap class | **Missing traceability link** |
| Missing contract | Requirement→capability/command links for Trading Quick Adds |
| Existing related | QA_QUICK_SALE; QA_ITEMIZED_SALE; QA_COLLECT; QA_DISPATCH; surface Quick Add rows; command-registry Quick Add commands |
| Resolved by existing approved decision? | No |
| Product approval required? | No |
| Proposed resolution | Link REQ-SRC-TD-QA to existing QA_* capabilities and TD Quick Add surfaces/commands; no new product behavior |
| Registry changes | requirement-registry.capabilityIds, surface-command-map if gaps |
| Acceptance contracts | Existing AT-P12 / industry journey JNY-TRD-FULL steps |
| Implementation phases | P5 |

### `REQ-SRC-TD-WIDGETS` — Pulse/Moments/Life/Memory

| Field | Value |
|---|---|
| Source | Trading V5.1 §6 |
| Moment types | TRADING_DISTRIBUTION |
| Kind | surface |
| Gap class | **Missing traceability link** |
| Missing contract | Requirement→WIDGET_* / metric / surface links for Trading Pulse/Moments/Life/Memory |
| Existing related | WIDGET_PULSE; WIDGET_MOMENTS; WIDGET_LIFE; WIDGET_MEMORY; p15 metric/widget registries |
| Resolved by existing approved decision? | Yes — D-15 |
| Product approval required? | No |
| Proposed resolution | Attach D-15 / METRICS_INDEPENDENT_FULFIL and WIDGET_* capabilities to this requirement |
| Registry changes | requirement-registry.capabilityIds, approvedDecisionIds |
| Acceptance contracts | INT-P15 ATC set |
| Implementation phases | P9 |

### `REQ-SRC-TD-ACCEPT` — Acceptance TD5-01–36

| Field | Value |
|---|---|
| Source | Trading V5.1 §acceptance |
| Moment types | TRADING_DISTRIBUTION |
| Kind | acceptance |
| Gap class | **Missing traceability link** |
| Missing contract | Requirement→unified acceptance alias map for TD5-01–36 source acceptance suite |
| Existing related | acceptance-test-registry / unified UNI-ATC rows covering trading journeys |
| Resolved by existing approved decision? | No |
| Product approval required? | No |
| Proposed resolution | Map TD5-* source acceptance IDs into acceptance-alias-map or requirement acceptanceContractIds; do not invent new scenarios if already covered |
| Registry changes | requirement-coverage.acceptanceContractIds, optional source-acceptance alias |
| Acceptance contracts | Preserve TD5 suite IDs as aliases where scenarios exist |
| Implementation phases | P5, P11 |

### `REQ-SRC-MFG-ACCEPT` — Acceptance MFG81-01–30

| Field | Value |
|---|---|
| Source | Manufacturing V8.1 App G |
| Moment types | MANUFACTURING |
| Kind | acceptance |
| Gap class | **Missing traceability link** |
| Missing contract | Requirement→acceptance alias for MFG81-01–30 |
| Existing related | Manufacturing commands/capabilities; JNY-MFG-FULL |
| Resolved by existing approved decision? | No |
| Product approval required? | No |
| Proposed resolution | Alias MFG81 suite into unified acceptance where scenarios exist |
| Registry changes | acceptance alias map, requirement acceptanceContractIds |
| Acceptance contracts | MFG81 aliases |
| Implementation phases | P7, P11 |

### `REQ-SRC-RTL-ACCEPT` — Acceptance RTL23-01–38

| Field | Value |
|---|---|
| Source | Retail V6.0 §10 |
| Moment types | RETAIL_STORE |
| Kind | acceptance |
| Gap class | **Missing traceability link** |
| Missing contract | Requirement→acceptance alias for RTL23-01–38 |
| Existing related | Retail commands; JNY-RTL-FULL; D-03; D-04 |
| Resolved by existing approved decision? | Yes — D-03, D-04 |
| Product approval required? | No |
| Proposed resolution | Alias RTL23 suite; bind D-03/D-04 |
| Registry changes | acceptance alias map, approvedDecisionIds |
| Acceptance contracts | RTL23 aliases |
| Implementation phases | P6, P11 |

### `REQ-SRC-MKT-QA` — Marketing QA-01–10

| Field | Value |
|---|---|
| Source | Marketing V6.0 §4B |
| Moment types | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |
| Kind | command |
| Gap class | **Missing traceability link** |
| Missing contract | Requirement→MKT_* QA capabilities/commands |
| Existing related | MKT_ACTIVITY; MKT_SPEND; MKT_CREATIVE; QA marketing surfaces |
| Resolved by existing approved decision? | No |
| Product approval required? | No |
| Proposed resolution | Link to existing MKT_* capabilities and campaign commands |
| Registry changes | requirement-registry.capabilityIds |
| Acceptance contracts | JNY-CLIENT-CAMP, JNY-OWN-CAMP |
| Implementation phases | P8 |

### `REQ-SRC-MKT-WIDGETS` — 17 AN-* widgets

| Field | Value |
|---|---|
| Source | Marketing V6.0 §4D |
| Moment types | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |
| Kind | surface |
| Gap class | **Missing traceability link** |
| Missing contract | Requirement→AN-* / marketing widget metric links |
| Existing related | p15 marketingMetrics=22; widget-registry |
| Resolved by existing approved decision? | Yes — D-15 |
| Product approval required? | No |
| Proposed resolution | Link marketing widgets/metrics; verify AN-* naming vs registry IDs |
| Registry changes | requirement capability/metric refs |
| Acceptance contracts | INT-P15 ATC |
| Implementation phases | P9 |

### `REQ-SRC-MKT-ACCEPT` — Acceptance AT-01–40 / ATT-01–12

| Field | Value |
|---|---|
| Source | Marketing V6.0 §9/§5 |
| Moment types | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |
| Kind | acceptance |
| Gap class | **Missing traceability link** |
| Missing contract | Requirement→AT-01–40 / ATT-01–12 acceptance aliases |
| Existing related | attention-rule-registry 24; intelligence acceptance |
| Resolved by existing approved decision? | No |
| Product approval required? | No |
| Proposed resolution | Alias marketing AT/ATT suites into unified acceptance |
| Registry changes | acceptance-alias-map |
| Acceptance contracts | AT/ATT aliases |
| Implementation phases | P8, P10, P11 |

### `REQ-TD-QA-HUB` — Quick Adds hub

| Field | Value |
|---|---|
| Source | T&D §3 |
| Moment types | TRADING_DISTRIBUTION |
| Kind | surface |
| Gap class | **Missing UI contract** |
| Missing contract | Dedicated Quick Adds hub surface ID linkage (UI navigation contract) |
| Existing related | Quick Add surfaces (~75); surface-registry |
| Resolved by existing approved decision? | No |
| Product approval required? | No |
| Proposed resolution | Ensure hub surface exists in surface-registry and links child QA surfaces; UI-only if no backend command |
| Registry changes | surface-registry, surface-command-map |
| Acceptance contracts | UI state + navigation acceptance |
| Implementation phases | P5, P11 |

### `REQ-SHARED-STATE-LOADING` — App state loading

| Field | Value |
|---|---|
| Source | All prototypes / T&D cm-states |
| Moment types | ALL |
| Kind | surface |
| Gap class | **Missing UI contract** |
| Missing contract | Shared loading-state surface/behavior contract across Moment types |
| Existing related | Prototype cm-states references; P1.7 surface list mentions loading states |
| Resolved by existing approved decision? | No |
| Product approval required? | No |
| Proposed resolution | Add shared UI-state surface contracts; no new backend commands |
| Registry changes | surface-registry shared state rows, client parity matrix |
| Acceptance contracts | Client parity loading |
| Implementation phases | P11 |

### `REQ-SHARED-STATE-EMPTY` — App state empty

| Field | Value |
|---|---|
| Source | All prototypes / T&D cm-states |
| Moment types | ALL |
| Kind | surface |
| Gap class | **Missing source artifact** |
| Missing contract | Shared empty-states HTML (NOT_SUPPLIED) + surface contract |
| Existing related | Baseline manifest Empty states HTML NOT_SUPPLIED |
| Resolved by existing approved decision? | No |
| Product approval required? | No |
| Proposed resolution | Import approved empty-states HTML when available; until then keep SOURCE_GAP; backend verification not blocked |
| Registry changes | source-registry when imported, surface empty-state contracts |
| Acceptance contracts | UI empty-state acceptance after asset import |
| Implementation phases | P11 |

### `REQ-SHARED-STATE-ERROR` — App state error

| Field | Value |
|---|---|
| Source | All prototypes / T&D cm-states |
| Moment types | ALL |
| Kind | surface |
| Gap class | **Missing UI contract** |
| Missing contract | Shared error-state surface/behavior contract |
| Existing related | security-error-registry; API error codes |
| Resolved by existing approved decision? | No |
| Product approval required? | No |
| Proposed resolution | Bind client error-state UX to existing error-code registry; UI contract only |
| Registry changes | surface-registry, client error mapping |
| Acceptance contracts | Client error-state parity |
| Implementation phases | P11 |

### `REQ-SHARED-STATE-RESTRICTED` — App state restricted

| Field | Value |
|---|---|
| Source | All prototypes / T&D cm-states |
| Moment types | ALL |
| Kind | surface |
| Gap class | **Missing traceability link** |
| Missing contract | Requirement→SEC-P16-01 restricted Moment / privilege UI state |
| Existing related | SEC-P16-01; privileged-moment-access-policy; SEC-P16A-ATC-001+ |
| Resolved by existing approved decision? | Yes — SEC-P16-01 |
| Product approval required? | No |
| Proposed resolution | Link requirement to SEC-P16-01 and restricted UI state surfaces |
| Registry changes | approvedDecisionIds, surface security state |
| Acceptance contracts | SEC-P16A-ATC restricted set |
| Implementation phases | P2, P11 |

### `REQ-SHARED-STATE-OFFLINE` — App state offline

| Field | Value |
|---|---|
| Source | All prototypes / T&D cm-states |
| Moment types | ALL |
| Kind | surface |
| Gap class | **Approved deferred feature** |
| Missing contract | Offline/connectivity failure UX — scope not fully specified in approved product decisions |
| Existing related | Prototype mentions; P1.7 surface list |
| Resolved by existing approved decision? | No |
| Product approval required? | Yes |
| Proposed resolution | Product decision: V1 offline behavior (fail-soft read cache vs hard block writes). Until then mark APPROVED_DEFERRED or PRODUCT_DECISION_REQUIRED |
| Registry changes | product-decisions if approved, requirement status |
| Acceptance contracts | Offline journey acceptance after decision |
| Implementation phases | P11 |

**Product decision options:**

- **A:** Online-only V1: show connectivity error; block writes — Simplest; matches many mobile backends
- **B:** Allow cached read-only Pulse/Moments offline; block commands — Better UX; needs cache contract
- **C:** Full offline command queue — Out of scope for V1; high complexity

**Recommendation:** B for read surfaces if feasible; otherwise A. Do not do C in V1.

### `REQ-SHARED-STATE-APPROVAL-PENDING` — App state approval-pending

| Field | Value |
|---|---|
| Source | All prototypes / T&D cm-states |
| Moment types | ALL |
| Kind | surface |
| Gap class | **Missing traceability link** |
| Missing contract | Requirement→approval sheet/pending state surfaces |
| Existing related | approval-state-machine; ApproveCommand; SEC-P16-05 |
| Resolved by existing approved decision? | Yes — SEC-P16-05, D-12 |
| Product approval required? | No |
| Proposed resolution | Link to approval UI surfaces and independent-approval policy |
| Registry changes | capability/surface links, approvedDecisionIds |
| Acceptance contracts | SEC-P16A independent approval ATCs |
| Implementation phases | P2, P11 |

### `REQ-SHARED-SETTINGS` — Settings

| Field | Value |
|---|---|
| Source | All specs / prototypes |
| Moment types | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |
| Kind | surface |
| Gap class | **Missing UI contract** |
| Missing contract | Company Settings surface→governance/command map completeness |
| Existing related | Company governance permissions; role-registry; SETUP_* |
| Resolved by existing approved decision? | No |
| Product approval required? | No |
| Proposed resolution | Enumerate Settings sub-surfaces and bind to existing governance commands/queries |
| Registry changes | surface-registry Settings tree, command/query maps |
| Acceptance contracts | Governance settings acceptance |
| Implementation phases | P2, P11 |

### `REQ-SHARED-DRAFTS` — Draft recovery

| Field | Value |
|---|---|
| Source | All specs / prototypes |
| Moment types | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |
| Kind | surface |
| Gap class | **Missing command contract** |
| Missing contract | Draft recovery persistence/command contract beyond draft command kind |
| Existing related | command kind=draft; SCHED_DRAFT_EXPIRE |
| Resolved by existing approved decision? | No |
| Product approval required? | No |
| Proposed resolution | Engineering: define draft store lifecycle + recovery query; product only if UX differs by industry |
| Registry changes | command/query/table for drafts if missing |
| Acceptance contracts | Draft save/recover/expire |
| Implementation phases | P2, P5-P8 |

### `REQ-SHARED-EXPORT` — Export / CSV

| Field | Value |
|---|---|
| Source | All specs / prototypes |
| Moment types | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |
| Kind | surface |
| Gap class | **Missing security contract** |
| Missing contract | Export/CSV authorization + audit binding on EXPORT_REPORT / story export |
| Existing related | EXPORT_REPORT; STORY_EXPORT job; SEC financial visibility; media policies |
| Resolved by existing approved decision? | Yes — SEC-P16-02, SEC-P16A-EG-EXPORT fail-closed |
| Product approval required? | No |
| Proposed resolution | Link EXPORT_REPORT to permission + audit events; preserve EG-EXPORT pending product approval |
| Registry changes | requirement→permission/audit, command-permission-map verify |
| Acceptance contracts | Export authz + finance redaction ATCs |
| Implementation phases | P2, P9, P11 |

### `REQ-SHARED-APPROVAL-SHEET` — Review and approval sheets

| Field | Value |
|---|---|
| Source | All specs / prototypes |
| Moment types | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |
| Kind | surface |
| Gap class | **Missing UI contract** |
| Missing contract | Approval sheet surface IDs fully enumerated vs approval engine |
| Existing related | approval policies; SEC-P16-05; Need Attention |
| Resolved by existing approved decision? | Yes — SEC-P16-05, D-12 |
| Product approval required? | No |
| Proposed resolution | Bind approval sheet surfaces to ApproveCommand/RejectApproval; UI-only chrome separate from commands |
| Registry changes | surface-command-map |
| Acceptance contracts | Independent approval ATCs |
| Implementation phases | P2, P11 |

### `REQ-SHARED-SOURCE-DRILL` — Source drilldowns

| Field | Value |
|---|---|
| Source | All specs / prototypes |
| Moment types | TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |
| Kind | surface |
| Gap class | **Missing traceability link** |
| Missing contract | Requirement→211 source-drilldown contracts + drilldown permission map |
| Existing related | source-drilldown-registry 211; drilldown-permission-map; SEC finance visibility |
| Resolved by existing approved decision? | Yes — SEC-P16-02, D-15 |
| Product approval required? | No |
| Proposed resolution | Link requirement to drilldown registry + permission map; no new product behavior |
| Registry changes | requirement refs |
| Acceptance contracts | Drilldown authz ATCs |
| Implementation phases | P9, P11 |

## 5 PARTIALLY_COVERED requirements

### `REQ-SRC-MFG-UNIFY` — Unified manufacturing moment

| Field | Value |
|---|---|
| Source | Manufacturing V8.1 §1 |
| Moment types | MANUFACTURING |
| Exists already | Five Moment types include MANUFACTURING; MFG_* capabilities; unified manufacturing in P1.1A |
| Missing | Explicit capabilityIds/approvedDecisionIds on this requirement row |
| Gap class | **Missing traceability link** |
| Resolved by existing decision? | Yes — P1.1 five Moment types |
| Product approval required? | No |
| Proposed resolution | Mark COVERED by linking MANUFACTURING pack capabilities; do not reintroduce split Moment types |

### `REQ-SRC-MFG-POST` — Posting permissions

| Field | Value |
|---|---|
| Source | Manufacturing V8.1 §8 |
| Moment types | MANUFACTURING |
| Exists already | command-permission-map; posting-effects; SEC finance visibility; MFG capabilities |
| Missing | Requirement→permission/posting invariant links |
| Gap class | **Missing traceability link** |
| Resolved by existing decision? | Yes — SEC-P16-02, ENG-P13 posting |
| Product approval required? | No |
| Proposed resolution | Link to permission + posting templates |

### `REQ-SRC-RTL-INVAR` — Binding retail invariants

| Field | Value |
|---|---|
| Source | Retail V6.0 §1.1 |
| Moment types | RETAIL_STORE |
| Exists already | D-03 retail order prohibition; D-04 deferred handover; INV_NEGATIVE_HARD_BLOCK; RTL_* capabilities |
| Missing | Requirement row capability/decision links |
| Gap class | **Missing traceability link** |
| Resolved by existing decision? | Yes — D-03, D-04 |
| Product approval required? | No |
| Proposed resolution | Attach D-03/D-04 and retail invariant caps; keep REQ-SRC-RTL-NOORD as NOT_APPLICABLE forbidden twin |

### `REQ-SRC-MKT-TYPES` — Client vs Own campaign

| Field | Value |
|---|---|
| Source | Marketing V6.0 §0 |
| Moment types | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |
| Exists already | CLIENT_CAMPAIGN vs OWN_BUSINESS_CAMPAIGN Moment types; D-06 ownership matrix; MKT_* command splits |
| Missing | Requirement linkage |
| Gap class | **Missing traceability link** |
| Resolved by existing decision? | Yes — D-06 |
| Product approval required? | No |
| Proposed resolution | Link D-06 + campaign Moment types; preserve Own Campaign billing prohibitions |

### `REQ-SRC-MKT-PERMS` — Roles & privilege matrix

| Field | Value |
|---|---|
| Source | Marketing V6.0 §6 |
| Moment types | CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN |
| Exists already | permission-registry; role-permission-map; MKT industry security matrix docs |
| Missing | Requirement→permission matrix link |
| Gap class | **Missing security contract** |
| Resolved by existing decision? | Yes — SEC-P16-01, SEC-P16-02 |
| Product approval required? | No |
| Proposed resolution | Link marketing privilege matrix requirement to role/permission maps |

## NOT_APPLICABLE

- `REQ-SRC-RTL-NOORD` — No new orders/PO; historic recovery via D-03 — Documented forbidden / superseded behavior; preserved as negative requirement (related: D-03)

Machine-readable: `registries/p17a/requirement-gap-diagnostic.json`.
