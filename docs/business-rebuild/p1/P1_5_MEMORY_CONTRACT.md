# P1.5 Memory Contract

**Question:** What happened, what changed, and what can we learn?

## Distinctions

- Original operational event vs corrected current interpretation vs historical as-of snapshot vs generated narrative.
- Do not rewrite original event history.
- Not every routine transaction is a milestone — use deterministic milestone eligibility + dedup.

## Memory event mappings (15)

| id | eventFamily | memoryViews | milestoneEligible |
|---|---|---|---|
| activity | activity | timeline,period_summary | False |
| approvals | approvals | timeline,period_summary | False |
| company | company | timeline,period_summary | False |
| drafts | drafts | timeline,period_summary | False |
| finance | finance | timeline,period_summary | True |
| inventory | inventory | timeline,period_summary | False |
| jobwork | jobwork | timeline,period_summary | False |
| marketing | marketing | timeline,period_summary | True |
| master | master | timeline,period_summary | False |
| mfg | mfg | timeline,period_summary | True |
| moment | moment | timeline,period_summary | True |
| orders | orders | timeline,period_summary | False |
| planning | planning | timeline,period_summary | False |
| stories | stories | timeline,period_summary | False |
| transfer | transfer | timeline,period_summary | False |

## Milestone rules (3)

| milestoneId | eligibility | dedupe |
|---|---|---|
| MIL-TARGET-HIT | target_progress>=100% | targetId+period |
| MIL-PROD-COMPLETE | batch_completed | batchId |
| MIL-CAMP-CLOSED | campaign_closed | campaignId |

## Memory widgets (20)

| widgetId | surfaceId | metrics | queryId |
|---|---|---|---|
| W-REQ-TD-MEM | REQ-TD-MEM | non-metric | Q-REQ-TD-MEM |
| W-REQ-MFG-MEM | REQ-MFG-MEM | non-metric | Q-REQ-MFG-MEM |
| W-REQ-RTL-MEM | REQ-RTL-MEM | non-metric | Q-REQ-RTL-MEM |
| W-REQ-MKT-MEM | REQ-MKT-MEM | non-metric | Q-REQ-MKT-MEM |
| W-REQ-TD-MEM-1 | REQ-TD-MEM-1 | non-metric | Q-REQ-TD-MEM-1 |
| W-REQ-TD-MEM-2 | REQ-TD-MEM-2 | non-metric | Q-REQ-TD-MEM-2 |
| W-REQ-TD-MEM-3 | REQ-TD-MEM-3 | non-metric | Q-REQ-TD-MEM-3 |
| W-REQ-TD-MEM-4 | REQ-TD-MEM-4 | non-metric | Q-REQ-TD-MEM-4 |
| W-REQ-TD-MEM-5 | REQ-TD-MEM-5 | non-metric | Q-REQ-TD-MEM-5 |
| W-REQ-TD-MEM-6 | REQ-TD-MEM-6 | non-metric | Q-REQ-TD-MEM-6 |
| W-REQ-TD-MEM-7 | REQ-TD-MEM-7 | non-metric | Q-REQ-TD-MEM-7 |
| W-REQ-TD-MEM-8 | REQ-TD-MEM-8 | non-metric | Q-REQ-TD-MEM-8 |
| W-REQ-TD-MEM-9 | REQ-TD-MEM-9 | non-metric | Q-REQ-TD-MEM-9 |
| W-REQ-TD-MEM-10 | REQ-TD-MEM-10 | non-metric | Q-REQ-TD-MEM-10 |
| W-REQ-TD-MEM-11 | REQ-TD-MEM-11 | non-metric | Q-REQ-TD-MEM-11 |
| W-REQ-TD-MEM-12 | REQ-TD-MEM-12 | non-metric | Q-REQ-TD-MEM-12 |
| W-REQ-MKT-AN-ME01 | REQ-MKT-AN-ME01 | MKT-TARGET-PROGRESS,MKT-SPEND | Q-REQ-MKT-AN-ME01 |
| W-REQ-MKT-AN-ME02 | REQ-MKT-AN-ME02 | MKT-TARGET-PROGRESS,MKT-SPEND | Q-REQ-MKT-AN-ME02 |
| W-REQ-MKT-AN-ME03 | REQ-MKT-AN-ME03 | MKT-TARGET-PROGRESS,MKT-SPEND | Q-REQ-MKT-AN-ME03 |
| W-REQ-MKT-AN-ME04 | REQ-MKT-AN-ME04 | MKT-TARGET-PROGRESS,MKT-SPEND | Q-REQ-MKT-AN-ME04 |
