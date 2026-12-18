# Business Acceptance Test Plan — NXT-B08.1

Executable after approved migrations + command registration. Until then: keep Save gated; do not simulate persistence success.

Environment: disposable `nxt032f` only; assert backlog fingerprint unchanged before/after.

## Plans and targets

| ID | Spec |
|---|---|
| P-01 | CreateBusinessPlan → row ACTIVE; GET plans returns it |
| P-02 | DefineBusinessTarget → UNIQUE ACTIVE key; pulse slot live |
| P-03 | ReviseBusinessTarget → prior SUPERSEDED; history intact; journals unchanged |
| P-04 | Progress calc reads ops (sales/expense/output) — never writes ledgers |
| P-05 | Concurrent Revise same version → one 200 one OCC conflict |
| P-06 | Unauthorized / revoked membership → 403 |

## Share update

| ID | Spec |
|---|---|
| U-01 | PostBusinessUpdate → visible to Moment members |
| U-02 | COMPANY_MEMBERS visibility vs MOMENT_MEMBERS |
| U-03 | CorrectBusinessUpdate → correction row + CORRECTED status |
| U-04 | Cross-company read/write denied |
| U-05 | Revoked membership denied |
| U-06 | No journal/inventory side effects |

## Documents

| ID | Spec |
|---|---|
| D-01 | Register with COMPLETED media_upload + source association |
| D-02 | Authorized preview/download path uses signed/mediated access — not raw public URL |
| D-03 | Unauthorized Moment/company → 403 / omit |
| D-04 | Archive → excluded from default list |
| D-05 | Invalid/pending media_upload_id → 400 |

## Marketing

| ID | Spec |
|---|---|
| M-01 | Creative lifecycle DRAFT→IN_REVIEW→APPROVED/REJECTED |
| M-02 | Calendar upsert + status transitions |
| M-03 | Activity recording on Client and Own |
| M-04 | RecordCampaignResult persists; **journal count delta = 0**; obligation delta = 0; inventory delta = 0 |
| M-05 | CorrectCampaignResult supersede chain |
| M-06 | Own forbids RecordSale/CollectMoney still; Client retains |
| M-07 | Trading Moment rejected for marketing cmds |

## Moment links

| ID | Spec |
|---|---|
| L-01 | Valid OBSERVATION_LINK between two accessible Moments |
| L-02 | Duplicate edge → 409 / idempotent same id |
| L-03 | Cross-company rejected |
| L-04 | Restricted Moment omitted / 403 |
| L-05 | Link creates **zero** journal/inventory posts |
| L-06 | STOCK_TRANSFER remains via transfer commands only |

## Regression (existing-schema)

| ID | Spec |
|---|---|
| R-01 | B08 journeys A/C/G/J/L remain PASS |
| R-02 | Trading/Retail/Mfg/Marketing Gate A financial fixtures unchanged |
| R-03 | Protected backlog fingerprint unchanged |
