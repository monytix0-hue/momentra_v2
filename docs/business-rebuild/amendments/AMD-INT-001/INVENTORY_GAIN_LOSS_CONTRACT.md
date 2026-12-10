# Inventory Gain/Loss Contract — DEC-INT-ADJ-ACCT-01

| Case | Posting | Notes |
|------|---------|-------|
| Known-cost shortage | Dr INVENTORY_LOSS / Cr INVENTORY | FIFO layer cost; not latest purchase price |
| Approved write-off | Same | Approval required; condition alone ≠ write-off |
| Evidenced genuine surplus | Dr INVENTORY / Cr INVENTORY_GAIN | Ownership + valuation evidence |
| Omitted purchase/opening/transfer/receipt | **Reject as gain** — use source correction | |
| Damaged/rejected retained | No automatic impairment | Condition flag only |
| Unknown-cost | No fabricated loss/gain | Incomplete valuation; ack ≠ accounting authority |
| Custody qty change | No company asset/gain/loss/COGS | Not AdjustStock ownership transfer |

Negative-stock hard block. HIGH risk AdjustStock predicates preserved (`amd-inv-001.risk.v1`). Company accounts only.
