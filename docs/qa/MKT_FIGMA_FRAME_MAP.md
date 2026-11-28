# MKT Figma Frame Map — Client Campaign populated hubs

Marketing Client (`CLIENT_CAMPAIGN`) populated Pulse / Moments / Life / Memory / Quick Add hub.
Figma file: `rknfN9EikSCdqmqXogR29o` (Brightline Client Campaign).

Sibling (Own / Harbor & Loom): [MKT_OWN_FIGMA_FRAME_MAP.md](MKT_OWN_FIGMA_FRAME_MAP.md).

Contract: [Momentra_Marketing_Campaigns_v5_1_Two_Business_Moments.docx](../../reference/Momentra_Marketing_Campaigns_v5_1_Two_Business_Moments.docx) — Client 17 widgets + 10 Quick Adds (Invoice / Collection Client-only). Accent indigo `#6366F1` → violet `#8B5CF6`.

| Surface | Node | Frame | Code path (Android / iOS) |
|---|---|---|---|
| Pulse | `5:29386` | MKT-PULSE-v12 · Brightline | `ClientMarketingHub` + `OperatingMomentPage` / `OperatingMomentHubView` |
| Moments | `5:29681` | MKT-MOMENTS-v12 · Brightline | same — boards + widgets M01–M04, MKT-RESULTS |
| Life | `5:29935` | MKT-LIFE-v12 · Brightline | same — L01–L04 |
| Memory | `5:30195` | MKT-MEMORY-v12 · Brightline | same — ME01–ME04 + Generate Business Story |
| Hub | `5:31464` | MKT-HUB-v5 · Brightline | `ClientMarketingQuickAddHub` |

**Skip (canvas row label only):** `246:22260` · Row label · Main tabs… — not a product screen.

## Widget IDs (Figma order)

| Screen | Order | AN codes |
|---|---|---|
| Pulse | P04 → P01 → P03 → P02 → P05 | AN-P01…AN-P05 |
| Moments | M01 → M02 → M03 → M04 → MKT-RESULTS | AN-M01…AN-M04 |
| Life | L01 → L02 → L03 → L04 | AN-L01…AN-L04 |
| Memory | ME01 → ME02 → ME03 → ME04 | AN-ME01…AN-ME04 |

Pulse metric groups (when present on projection): `ATTENTION`, `TARGET_BUDGET`, `PAYMENT_READINESS`, `FINANCE`, `ACTIVITY`.

## Quick Add hub groups (MKT-HUB-v5)

| Group | Kind | Tiles | Route (Client only) |
|---|---|---|---|
| Core | WRITE | Activity, Progress, Spend, Payment, Invoice, Collection, Budget/Revision, Result, Approval | QA-01…QA-10 capture sheet |
| Support | NAV / mapsTo | Clients & vendors, Services & rate card, Channels & teams, Invite & QR, Issue → `UPDATE` | Marketing masters tabs / QA-09 |
| Utilities | UTILITY | Hold, Transfer, Reprint | Utility sheets (Hold/Resume, Budget transfer, read-only Reprint) |

Projection fields: `tagline = "Plan. Launch. Measure."`, `quickAddHub = clientCampaignQuickAddHub()` from `operating-catalog.ts`.
Routing helper: APK `MarketingMasterCopy.tabForTile` / iOS `ClientMarketingHub.routeTile` (utilities win over `mapsTo`).

## Bottom sheets — 60 frames (Quick Add hub · Pulse · Moments · Life · Memory)

All rows below are `CLIENT_CAMPAIGN` only. Code: APK `ui/shell/business/marketing/*` · iOS `Shell/BusinessOperating/*`.

### Masters (row `246:22263`) and master forms (row `246:22264`)

| Node | Frame | APK | iOS |
|---|---|---|---|
| `5:31876` | MKT-MASTER · Invite & QR | `MarketingClientMastersSheet` | `MarketingClientMastersView` (Invite tab → `BusinessInviteQrView`) |
| `5:31960` | MKT-MASTER · Clients & vendors | `MarketingClientMastersSheet` | `MarketingClientMastersView` |
| `5:32029` | MKT-MASTER · Services & rate card | `MarketingClientMastersSheet` | `MarketingClientMastersView` (services + rate cards) |
| `5:32134` | MKT-MASTER · Channels & teams | `MarketingClientMastersSheet` | `MarketingClientMastersView` |
| `5:32207` | MKT-FORM · New / Edit Client or Vendor | party form · `MarketingMasterCopy.partyPayload` | `MarketingPartyForm` |
| `5:32307` | MKT-FORM · Add / Edit Channel or Team | channel/team form · `channelPayload` | `MarketingChannelTeamForm` |
| `5:32390` | MKT-MASTER · Create service | service form · `servicePayload` | `MarketingServiceForm` |
| `5:32521` | MKT-MASTER · Create rate card | price-list endpoint + `payload.rateCard = true` | `MarketingRateCardForm` (`createOperatingPriceList`) |

### Quick Add capture (rows `246:22265`–`246:22274`)

| Node | Frame | Write | APK / iOS |
|---|---|---|---|
| `5:30680` | MKT-QA-01 · Add Activity | `ACTIVITY` (no money) | `MarketingClientForm` / `MarketingCaptureForm` |
| `5:30760` | MKT-QA-02 · Update Progress | `PROGRESS` (incremental vs cumulative, proof) | same |
| `5:30834` | MKT-QA-03 · Record Spend | `SPEND` → payable (saved vendor) | same |
| `5:30911` | MKT-QA-04 · Record Payment | `PAYMENT` against open AP | same |
| `57:15846` | MKT-QA-04 · Record Payment · Empty · no open AP | empty state | same (`paymentEmptyFigma`) |
| `5:30982` | MKT-QA-05 · Record Invoice | `INVOICE` → AR (saved client, services) | same |
| `5:31111` | MKT-QA-06 · Record Collection | `COLLECTION` against open AR (+TDS) | same |
| `57:15917` | MKT-QA-06 · Record Collection · Empty · no open AR | empty state | same (`collectionEmptyFigma`) |
| `5:31186` | MKT-QA-07 · Budget / Target Revision | `REVISION` (vN→vN+1, channel allocation nets to 0) | same |
| `5:31253` | MKT-QA-08 · Approval / Decision | `POST …/decide` or `APPROVAL` request/delegate | same |
| `5:31319` | MKT-QA-09 · Team Update / Issue | `UPDATE` (severity for Issue/Risk) | same |
| `5:31387` | MKT-QA-10 · Campaign Result | one `RESULT` per measured metric row (blank ≠ 0) | same |

Validation: APK `MarketingClientValidation` / iOS `MarketingCaptureValidation` — client checks + backend `details.fieldErrors` → inline red rows; date-conflict cards on QA-04 / QA-06 / QA-07. Idempotency: one draft-scoped key per sheet (`momentId:MODE`), reused on retry, rotated after a confirmed save or discard (`ClientMarketingSaveFlow`); multi-row results use `<key>-r<i>`.

### Quick Add utilities (row `246:22275`)

| Node | Frame | Write | APK / iOS |
|---|---|---|---|
| `5:32661` | MKT-QA-HOLD · Campaign hold | `UPDATE{updateType HOLD, holdStatus HELD/RELEASED}` | `MarketingClientUtilitySheets` / `MarketingUtilitySheets` |
| `5:32839` | MKT-QA-TRANSFER · Budget transfer | `REVISION{CHANNEL_ALLOCATION}` ± moves, zero spend | same |
| `5:32929` | MKT-QA-REPRINT · Reprint invoice | read-only `GET …/document?kind=INVOICE` + share | same |

### Quick Add states (row `246:22276`)

| Node | Frame | APK / iOS |
|---|---|---|
| `59:15769` | MKT-QA-STATE · Saved toast → hub | top toast 4.2 s, "View" → Pulse (`usesQaSavedToast`) |
| `54:17111` | MKT-QA-STATE · Discard changes? | `OperatingQaOverlay` + `OperatingQaStates.marketing` ("in this campaign") |
| `57:16065` | MKT-QA-STATE · Permission denied | same |
| `57:16075` | MKT-QA-STATE · Loading | same |
| `64:16631` | MKT-QA-STATE · Saving… → toast | same; "Back to hub" keeps the save running |

### View all (rows `246:22277`–`246:22280`) — `ClientMarketingViewAllSheet` (APK + iOS)

Period chips This month / Last month / Custom range · status chips per `OperatingSheetChrome.statusFilters` · `GET /widgets/:id/sources?period=&status=`.

| Node | Widget | Frame | Footer |
|---|---|---|---|
| `5:34152` | P01 | Pulse · Target & Budget | Open Quick Add |
| `5:34250` | P04 | Pulse · Needs Attention | Resolve all |
| `5:34337` | P03 | Pulse · Payment Readiness | Record payment |
| `5:34417` | P02 | Pulse · Finance | Open Quick Add |
| `5:34510` | P05 | Pulse · Activity | Open Quick Add |
| `5:34603` | M01 | Moments · Campaign / Moment | Open Quick Add |
| `5:34702` | M02 | Moments · People | Open Quick Add |
| `5:34796` | M03 | Moments · Channels & Network | Open Quick Add |
| `5:34884` | M04 | Moments · Open Commitments | Resolve commitments |
| `5:34971` | L01 | Life · Current Campaign | Open Quick Add |
| `5:35053` | L02 | Life · Channel Activity | Open Quick Add |
| `5:35160` | L03 | Life · Money Moving | Record payment |
| `5:35253` | L04 | Life · People Today | Open Quick Add |
| `5:35340` | ME01 | Memory · Monthly Memory | Open Memory |
| `5:35433` | ME02 | Memory · Money Memory | Open Memory |
| `5:35525` | ME03 | Memory · People & Activity | Open Memory |
| `5:35605` | ME04 | Memory · Patterns & Decisions | Open Memory |

### Memory story (row `246:22281`) — `OperatingStoryConfigSheet`, noun `campaign`, pages `MARKETING_STORY_PAGES` (Campaign · Spend · Results · People)

| Node | Frame |
|---|---|
| `5:35694` | MKT-STORY-CONFIG · Create story |
| `5:35764` | MKT-STORY-GENERATING · Composing |
| `5:35797` · `5:35856` · `5:35941` · `5:36011` | MKT-STORY-P1…P4 (Business moment · In motion · Earned · Money moving) |
| `5:36077` · `5:36159` · `5:36247` · `5:36345` | MKT-STORY-P5…P8 (Work · People · Carries forward · Story so far) |
| `5:36418` | MKT-STORY-SAVED |
| `5:36472` | MKT-STORY-SHARE · Share sheet |

iOS note: `TradingStoryExperience` has no per-vertical page list yet; `ClientMarketingStory.pages` carries the contract.

### Browsers / component kit (rows `246:22283`–`246:22284`)

| Node | Frame | Code |
|---|---|---|
| `5:33019` | MKT-SHEET · Services browser | QA-05 service picker (`SERVICE` LOV, `servicesBrowserFigma`) |
| `5:33079` | MKT-SHEET · Media browser | QA-02 proof / evidence URL field |
| `64:17499` | MKT · More details (component kit) | shared optional-field section in QA sheets |

Count: 8 masters + 12 capture + 3 utilities + 5 states + 17 view-all + 12 story + 3 browsers/kit = **60**. The 60/18 split was rebuilt from the row grouping on the canvas (the live selection could not be re-read). `64:17499` is the one inferred entry.

### Skipped — canvas row labels only (18, not product screens)

| Node | Label |
|---|---|
| `246:22264` | Master forms — new or edit client or vendor, channel or team, create service, create rate card |
| `246:22265` | Quick Add · Add Activity |
| `246:22266` | Quick Add · Update Progress |
| `246:22267` | Quick Add · Record Spend |
| `246:22268` | Quick Add · Record Payment — default, empty (no open AP) |
| `246:22269` | Quick Add · Record Invoice |
| `246:22270` | Quick Add · Record Collection — default, empty (no open AR) |
| `246:22271` | Quick Add · Budget / Target Revision |
| `246:22272` | Quick Add · Approval / Decision |
| `246:22273` | Quick Add · Team Update / Issue |
| `246:22274` | Quick Add · Campaign Result |
| `246:22275` | Quick Add utilities — campaign hold, budget transfer, reprint invoice |
| `246:22276` | Quick Add · Save, discard and other states |
| `246:22277` | View all · Pulse |
| `246:22278` | View all · Moments |
| `246:22279` | View all · Life |
| `246:22280` | View all · Memory |
| `246:22281` | Stories — create, composing, chapters 1–8, saved, share |

### Pickers used by the sheets (reference; not in the 60)

Dates `5:33833` / `5:33957` / `5:34014` · People `55:16428` · Vendors `55:15744` · Channels `55:15896` · Open invoices `55:16124` · Open payables `55:16048` · Payment methods `55:16200` · Activities `55:15972` · Spend categories `55:15820` · Metrics `55:16276` · Milestones `55:16352` · Reasons `55:16504` · value pickers `118:20975`…`118:21812`. LOV: APK `buildMarketingClientLovOptions` / iOS `buildMarketingClientLovOptions` (CLIENT, VENDOR, SERVICE, OPEN_ACTIVITIES, TEAM_MEMBER, APPROVAL_ITEM, POSTED_INVOICE, METRIC, ATTRIBUTION_MODEL, MARKETING_SPEND_CATEGORY, CHANNEL, OPEN_INVOICES / OPEN_PAYABLES).

## Tokens / palette

`color.domain.marketing.*` in `design/tokens/business.tokens.json` → `BusinessTokens.Colors.MARKETING*` / `marketing*`. Hub routes `CLIENT_CAMPAIGN` through `HubPalette` indigo (not Own magenta). Sheets use `ClientMarketingSheetTheme` (APK) / `OperatingSheetTheme.marketingClient` (iOS). Generated tokens unchanged.

## Out of scope here

- Own Business Campaign frames (separate Own hub kit — see sibling map)
- Pixel-perfect app-wide tab bar / ID pills
