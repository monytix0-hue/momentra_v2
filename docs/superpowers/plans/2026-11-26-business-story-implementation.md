# 12 Business Story Design Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement 12 Figma business story designs by creating full story composers for Marketing Campaigns, Retail/Food/Consumer, Manufacturing/Production, and Distribution/Dealership moments.

**Architecture:** This plan builds on existing Trading/Distribution story (trading-story-v3.ts) which uses real data from operating_event rows with metrics M01-M18. Current implementation:
- **Trading/Distribution**: Fully implemented (trading-story-v3.ts) - 8 pages P1-P8 using TradingFactsBundle
- **Marketing, Retail, Manufacturing**: Phase 1A stubs (empty snapshots with 5 basic pages)
- **Distribution**: Partial stub (distribution-story.ts exists but uses empty pattern with 8 chapters)

**Tech Stack:** TypeScript (backend/typescript), SQL (Postgres), iOS/Android SwiftUI/Compose consumers.

**Spec References:**
- Trading/Distribution Story: docs/qa/TRD_FIGMA_FRAME_MAP.md (nodes `5:19386`–`5:21249` for P1-P8)
- Retail Story: docs/qa/RTL_FIGMA_FRAME_MAP.md (Story nodes `5:83327`–`5:84105`)
- Marketing Story: docs/qa/MKT_FIGMA_FRAME_MAP.md + MKT_OWN_FIGMA_FRAME_MAP.md
- Manufacturing Story: docs/qa/MFG_FIGMA_FRAME_MAP.md
- Distribution Story: docs/qa/DST_FIGMA_FRAME_MAP.md

## Global Constraints

- Business story chapters follow: P1-Cover, P2-Moment, P3-Together, P4-Money, P5-Close (group pattern) OR 8-page family pattern
- Each family has 8 story chapters defined in profiles.ts: `mc-`, `rf-`, `mf-`, `dst-` prefixes for Marketing, Retail, Manufacturing, Distribution
- Metrics come from `business.operating_event` rows via `computeTradingFacts` (M01-M18) or family-specific metrics
- Currency and targets come from `business_system_setup.preferences`
- Missing data is "Not recorded" not zero
- GST is optional, included only when enabled in setup
- All writes require idempotency keys, go through `runCommand`

## Review Focus

1. **Family-specific narratives**: Marketing stories focus on campaign results, retail on revenue/orders, manufacturing on output/profit, distribution on dealer flow
2. **Missing data handling**: Empty states should show "Not recorded" or "Partial" not zeros
3. **Channel requirements**: Marketing campaigns may be optional channels; retail/consumer require channels
4. **Target vs actual**: Marketing campaigns have targets; retail/manufacturing may; distribution tracks order fulfillment
5. **GST handling**: GST snapshot only when enabled; must track output-credit difference

---

## Background Analysis

### Current State
Looking at the existing code:

1. **Trading/Distribution (trading-story-v3.ts)**: Fully implemented with `composeTradingStoryPages` generating 8 pages (P1-P8) with real metrics from `computeTradingFacts`

2. **Marketing (marketing-story.ts)**: Currently a Phase 1A stub returning empty snapshot
   - Chapters defined: mc-moment, mc-motion, mc-results, mc-money, mc-channels, mc-people, mc-attention, mc-sofar
   - Family profile: 'MARKETING_CAMPAIGN'

3. **Retail/Food/Consumer (retail-story.ts)**: Currently a Phase 1A stub
   - Chapters defined: rf-moment, rf-motion, rf-revenue, rf-money, rf-operations, rf-people, rf-attention, rf-sofar
   - Family profile: 'RETAIL_FOOD_CONSUMER'

4. **Manufacturing/Production (manufacturing-story.ts)**: Currently a Phase 1A stub
   - Chapters defined: mf-moment, mf-motion, mf-output, mf-money, mf-materials, mf-people, mf-attention, mf-sofar
   - Family profile: 'MANUFACTURING_MADE_TO_ORDER'

5. **Distribution (distribution-story.ts)**: Exists but uses empty stub pattern; chapter IDs match profiles.ts `DISTRIBUTION_STORY_CHAPTERS`

### Key Pattern from Trading Story
The `composeTradingStoryPages` function:
- Takes `TradingFactsBundle` with metrics M01-M18
- Computes net sales, collections, receivables, purchases, payments
- Generates 8 pages with:
  - Cover (hero metric + key stats)
  - Motion (timeline of events)
  - Sales/Orders (gross/net/credits/target/order remaining)
  - Money (collections/receivables/payables/payments/cash/GST)
  - Stocks (purchases/stock on hand/fulfilment gap)
  - People (coverage %/attribution)
  - Attention (overdue items needing action)
  - So Far (narrative summary)

---

## Implementation Tasks

### Task 1: Update Snapshot Integration for Business Families

**Files:**
- Modify: `backend/typescript/src/modules/story/snapshot.ts`

**Current state:** `buildMomentStorySnapshot` shows Phase 1A stubs for marketing/retail/manufacturing (lines 513-546)

**Task:** Update routing logic to call proper family-specific composers when `family_code` matches BUSINESS families.

**Key change:** The function currently imports and calls retail/distribution/marketing story stubs. Need to detect business family and route to proper composer with real data.

- [ ] **Step 1: Read current snapshot.ts implementation** (lines 513-546)
- [ ] **Step 2: Remove Phase 1A stub calls for business families**
- [ ] **Step 3: Implement business family routing with real event data loading**

### Task 2: Enhance Distribution Story Composer

**Files:**
- Modify: `backend/typescript/src/modules/story/distribution-story.ts`
- Create: `backend/typescript/tests/distribution-story.test.ts`

**Interfaces:**
- Consumes: `DistributionStoryInput` with operating events
- Produces: `StorySnapshot` with 8 DST chapters using TradingFactsBundle

**Note:** Distribution story should follow Trading story pattern (P1-P8) with modified labels:
- P1: Net Sales (dealer side)
- P2: Events Timeline
- P3: Order/Sales
- P4: Money (collections/payables)
- P5: Stock
- P6: Network (dealers/channels)
- P7: Attention (overdue items)
- P8: Story So Far

- [ ] **Step 1: Write the failing test**

```typescript
// tests/distribution-story.test.ts
describe('composeDistributionStory', () => {
  it('returns 8 chapters for distribution with dealer events', () => {
    const snapshot = composeDistributionStory({
      momentId: 'dist-moment',
      title: 'Metro Distribution',
      subtype: 'DISTRIBUTION_DEALERSHIP',
      currency: 'INR',
      startAt: '2024-01-01T00:00:00Z',
      endAt: '2024-03-31T23:59:59Z',
      channels: ['General Trade', 'Modern Trade'],
      events: [
        { operatingEventId: 'sale1', eventType: 'SALE', title: 'Dealer Order', 
          amount: '500000', counterpartyName: 'Dealer A', paymentStatus: 'PAID', approvalStatus: 'APPROVED', occurredAt: '2024-02-15T00:00:00Z' },
        { operatingEventId: 'pur1', eventType: 'PURCHASE', title: 'Brand Purchase',
          amount: '300000', counterpartyName: 'Supplier X', paymentStatus: 'PAID', approvalStatus: 'APPROVED', occurredAt: '2024-01-20T00:00:00Z' },
      ],
    });

    expect(snapshot.chapters.length).toBe(8);
    expect(snapshot.chapters).toContain('dst-moment');
    expect(snapshot.metrics.sales).toBe('₹500k');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd backend/typescript
npm test tests/distribution-story.test.ts
```
Expected: FAIL - function returns empty stub

- [ ] **Step 3: Implement `composeDistributionStory` based on trading-pattern**
  - Reuse TradingFactsBundle computation
  - Adapt page titles and narratives for distribution
  - Handle distribution-specific events (SHIPMENT, DELIVERY)

- [ ] **Step 4: Run test to verify it passes**

- [ ] **Step 5: Commit**

### Task 3: Create Marketing Campaign Story Composer

**Files:**
- Modify: `backend/typescript/src/modules/story/marketing-story.ts`
- Create: `backend/typescript/tests/marketing-story.test.ts`

**Interfaces:**
- Consumes: `MarketingStoryInput` with events (sales, spend, payments, channels)
- Produces: `StorySnapshot` with 8 MKT chapters using computed metrics

**Marketing-Specific Considerations:**
- Track attributed sales vs spend
- Channel performance metrics
- Client vs Own business campaign differences (client adds Invoice/Collection)
- Target attainment for campaigns

- [ ] **Step 1: Write the failing test**

```typescript
// tests/marketing-story.test.ts
describe('composeMarketingStory', () => {
  it('returns 8 chapters for marketing campaign with spend and sales', () => {
    const snapshot = composeMarketingStory({
      momentId: 'mkt-moment',
      title: 'Q4 Brand Launch',
      subtype: 'CLIENT_CAMPAIGN',
      currency: 'INR',
      channels: ['Paid Social', 'Influencer'],
      participants: ['Agency Team'],
      events: [
        { operatingEventId: 'sale1', eventType: 'SALE', title: 'Conversion Sale',
          amount: '250000', counterpartyName: 'Customer A', paymentStatus: 'PAID', approvalStatus: 'APPROVED', occurredAt: '2024-02-15T00:00:00Z' },
        { operatingEventId: 'spend1', eventType: 'SPEND', title: 'Ad Spend',
          amount: '50000', counterpartyName: 'Meta', paymentStatus: 'PAID', approvalStatus: 'APPROVED', occurredAt: '2024-01-15T00:00:00Z' },
      ],
    });

    expect(snapshot.chapters).toContain('mc-moment');
    expect(snapshot.chapters).toContain('mc-results');
    expect(snapshot.chapters).toContain('mc-money');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

- [ ] **Step 3: Implement `composeMarketingStory`**
  - P1: Campaign Moment (sales, spend summary)
  - P2: Motion (timeline of campaign activities)
  - P3: Results (channel breakdown, attributed sales)
  - P4: Money (spend vs results)
  - P5: Channels (used channels)
  - P6: People (team participants)
  - P7: Attention (underperformance, pending approvals)
  - P8: Story So Far

- [ ] **Step 4: Run test to verify it passes**

- [ ] **Step 5: Commit**

### Task 4: Create Retail/Food/Consumer Story Composer

**Files:**
- Modify: `backend/typescript/src/modules/story/retail-story.ts`
- Create: `backend/typescript/tests/retail-story.test.ts`

**Interfaces:**
- Consumes: `RetailStoryInput` with events (sales, purchases, payments, orders)
- Produces: `StorySnapshot` with 8 RF chapters using computed metrics

**Retail-Specific Considerations:**
- Order commitment tracking (orders → sales → dispatch)
- Channel requirements (must have channel)
- Stock movement rules
- Credit vs cash sales

- [ ] **Step 1: Write the failing test**

```typescript
// tests/retail-story.test.ts
describe('composeRetailStory', () => {
  it('returns 8 chapters for retail store with sales and purchase data', () => {
    const snapshot = composeRetailStory({
      momentId: 'retail-moment',
      title: 'Harbor Mart',
      subtype: 'RETAIL_STORE',
      currency: 'INR',
      channels: ['In-store', 'WhatsApp'],
      events: [
        { operatingEventId: 'sale1', eventType: 'SALE', title: 'Customer Purchase', 
          amount: '75000', paymentStatus: 'PAID', approvalStatus: 'APPROVED', occurredAt: '2024-02-15T00:00:00Z' },
        { operatingEventId: 'pur1', eventType: 'PURCHASE', title: 'Stock Purchase',
          amount: '30000', paymentStatus: 'PAID', approvalStatus: 'APPROVED', occurredAt: '2024-01-20T00:00:00Z' },
      ],
    });

    expect(snapshot.chapters).toContain('rf-revenue');
    expect(snapshot.chapters).toContain('rf-money');
    expect(snapshot.metrics.revenue).toBe('₹75k');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

- [ ] **Step 3: Implement `composeRetailStory`**
  - P1: Retail Moment (revenue snapshot)
  - P2: Motion (sales timeline, orders)
  - P3: Revenue (gross/net, orders)
  - P4: Money (cash collected, receivables, payables)
  - P5: Operations (stock, orders)
  - P6: People (team)
  - P7: Attention (overdue items, stock gaps)
  - P8: Story So Far

- [ ] **Step 4: Run test to verify it passes**

- [ ] **Step 5: Commit**

### Task 5: Create Manufacturing/Production Story Composer

**Files:**
- Modify: `backend/typescript/src/modules/story/manufacturing-story.ts`
- Create: `backend/typescript/tests/manufacturing-story.test.ts`

**Interfaces:**
- Consumes: `ManufacturingStoryInput` with orders, production, sales, deliveries
- Produces: `StorySnapshot` with 8 MF chapters using computed metrics

**Manufacturing-Specific Considerations:**
- Order → production → delivery flow
- Accepted vs rejected output
- Materials procurement tracking
- Budget/quota progress

- [ ] **Step 1: Write the failing test**

```typescript
// tests/manufacturing-story.test.ts
describe('composeManufacturingStory', () => {
  it('returns 8 chapters for manufacturing with orders and production', () => {
    const snapshot = composeManufacturingStory({
      momentId: 'mfg-moment',
      title: 'Forge & Form',
      subtype: 'STANDARD_PRODUCTION',
      currency: 'INR',
      events: [
        { operatingEventId: 'order1', eventType: 'CUSTOMER_ORDER', title: 'Customer Order',
          quantity: '100', submittedByUserId: 'user1', approvalStatus: 'APPROVED', occurredAt: '2024-01-10T00:00:00Z' },
        { operatingEventId: 'prod1', eventType: 'PRODUCTION', title: 'Production Output',
          quantity: '100', paymentStatus: 'NONE', approvalStatus: 'APPROVED', occurredAt: '2024-02-15T00:00:00Z' },
        { operatingEventId: 'sale1', eventType: 'SALE', title: 'Invoice Sale',
          amount: '100000', paymentStatus: 'PAID', approvalStatus: 'APPROVED', occurredAt: '2024-02-20T00:00:00Z' },
      ],
    });

    expect(snapshot.chapters).toContain('mf-output');
    expect(snapshot.chapters).toContain('mf-money');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

- [ ] **Step 3: Implement `composeManufacturingStory`**
  - P1: Manufacturing Moment overview
  - P2: Motion (production schedule)
  - P3: Output (production, accepted units)
  - P4: Money (cost vs sales)
  - P5: Materials (purchases, stock)
  - P6: People (team)
  - P7: Attention (unfinished orders, gaps)
  - P8: Story So Far

- [ ] **Step 4: Run test to verify it passes**

- [ ] **Step 5: Commit**

### Task 6: Update Snapshot Integration to Call Family Composers

**Files:**
- Modify: `backend/typescript/src/modules/story/snapshot.ts`

**Task:** Replace Phase 1A stub routing with actual implementations for:
- MARKETING_CAMPAIGNS family
- RETAIL_CONSUMER family  
- MANUFACTURING_PRODUCTION family
- TRADING_DISTRIBUTION family (already uses stub but should use trading-story-v3)

- [ ] **Step 1: Update routing in `buildMomentStorySnapshot`**
- [ ] **Step 2: Add marketing/retail/manufacturing story route logic**
- [ ] **Step 3: Verify distribution routes to composeDistributionStory**

### Task 7: iOS/Android Story View Updates

Based on TradingStoryExperience.swift pattern, need to create:

**iOS Files:**
- Create: `momentra/Shell/BusinessOperating/MarketingStoryExperience.swift`
- Create: `momentra/Shell/BusinessOperating/RetailStoryExperience.swift`
- Create: `momentra/Shell/BusinessOperating/ManufacturingStoryExperience.swift`

**Android Files:**
- Update: `apk/app/src/main/java/com/example/momentra/ui/shell/business/shared/` existing story components

**Common changes:**
- Family-specific color theming
- Chapter ID mapping to page layouts
- Hero metrics per family
- Card layouts for metrics

### Task 8-12: Documentation and Testing

- [ ] **Task 8**: Write integration tests for all 5 story composers
- [ ] **Task 9**: Update BUSINESS_BACKEND.md with story integration notes
- [ ] **Task 10**: Create API contract documentation for story pages
- [ ] **Task 11**: Add examples for each story type in docs/implementation/
- [ ] **Task 12**: Verify iOS/Android display works with new story data

---

## Estimated Effort

- 5 story composers × 3 hours dev + testing = 15 hours
- Distribution enhancement: 2 hours
- Snapshot integration update: 2 hours
- iOS/Android view updates: 8 hours
- Documentation and tests: 5 hours
- **Total: ~32 hours**

## Dependencies

- Trading/Distribution story (trading-story-v3.ts) is the reference implementation
- M01-M18 metrics from trading-facts.ts are reusable with adaptations
- Profiles.ts chapter definitions already exist
- API routes in router.ts already exist for story operations
- iOS/Android story viewers already implemented for Trading - need adaptation

## Success Criteria

- [ ] All 4 business families have working story composers
- [ ] Stories generate 8 pages with real operating event data
- [ ] Missing data shows "Not recorded" not zero
- [ ] GST pages appear when enabled in setup
- [ ] iOS/Android apps display all story pages correctly
- [ ] Tests pass for all composers