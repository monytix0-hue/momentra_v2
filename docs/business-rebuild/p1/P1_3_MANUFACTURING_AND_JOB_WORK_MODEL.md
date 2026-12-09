# P1.3 Manufacturing and Job Work Model

## Manufacturing (D-05, D-06, D-24)

- BOM expected ≠ actual consumption
- Actual consumption → `production_consumption` + `inventory_movement` with lineage
- Outputs distinguishable: ACCEPTED / REJECTED / HELD / REWORK / SCRAP / BYPRODUCT
- Negative stock rejected on consume
- Overcommit on **plan** may warn; execution rejects negative availability
- Cost allocation source-linked; no expense duplication; over-allocation rejected
- Multi-output split gated by ENG-P13-02

## Job work

- Give/Take orders; ownership on lines
- Custody movements do not auto-convert to company-owned stock
- Service invoice does not move stock
- Overbilling (`invoiced_qty > completed_billable_qty`) rejected
- Unresolved ownership blocks ownership-changing events

> **P1.3A:** ENG-P13-02 APPROVED — Explicit allocation weights via versioned templates/overrides; ENG-P13-07 custody tracking without commission settlement.
