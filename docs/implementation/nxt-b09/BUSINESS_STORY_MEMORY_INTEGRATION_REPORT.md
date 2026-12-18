# Business Story — Memory Integration Report

## Entry points

| Moment type | Surface | Behavior |
|---|---|---|
| Trading & Distribution | `TradingMemorySurface` | Period selector + Story card → `BusinessStoryHost` |
| Retail Store | `RetailMemorySurface` | Story entry → host (Restaurant/Services blocked) |
| Manufacturing | `MfgMemorySurface` | Story entry → host |
| Client Campaign | `MktMemory` | Story entry → Client host |
| Own Business Campaign | `MktMemory` | Story entry → Own host (no client billing copy) |

## Period navigation

Uses existing `TradingReportingPeriod` (This month / Last month / This quarter / FY) for Trading; other industries use the same period enum for preview labeling. Generating a period Story does **not** create or replace a Business Moment.

## Live vs saved

| Mode | Behavior |
|---|---|
| Live preview | Composed from current pulse/projection; `isLivePreview=true` |
| In-session library | Reopen of generated previews in the same app session |
| Saved historical | Empty until `biz.business_story*` schema approved |
| Save control | Always attempts backend; default outcome `BlockedPendingSchema` |

## Journal / related records

Source refs exposed via View sources in the Story viewer. Related operational records remain on Pulse/Moments — Story does not duplicate ledgers.
