# P1.7 Requirement Traceability Matrix

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7 design-only — unified traceability, QA plan, implementation readiness; `runtimeTestsExecuted=0`.

## Coverage summary

Historical baseline cited **201** requirements; authoritative registry now has **230**.

Denominator includes unresolved statuses (no exclusion tricks).

| Status | Count |
|---|---|
| CONTRACT_GAP | 20 |
| COVERED | 204 |
| NOT_APPLICABLE | 1 |
| PARTIALLY_COVERED | 5 |

| Metric | Value |
|---|---:|
| COVERED | 204 |
| PARTIALLY_COVERED | 5 |
| CONTRACT_GAP | 20 |
| NOT_APPLICABLE | 1 |
| Covered-only ratio | 0.887 |
| Covered+partial ratio | 0.9087 |

| Requirement ID | Status | Title | Moment types |
|---|---|---|---|
| REQ-SRC-TD-POSTING | COVERED | Canonical posting separation | TRADING_DISTRIBUTION |
| REQ-SRC-TD-QA | CONTRACT_GAP | Quick Add contracts | TRADING_DISTRIBUTION |
| REQ-SRC-TD-CM | COVERED | Connected Moments transfers | TRADING_DISTRIBUTION |
| REQ-SRC-TD-WIDGETS | CONTRACT_GAP | Pulse/Moments/Life/Memory | TRADING_DISTRIBUTION |
| REQ-SRC-TD-ACCEPT | CONTRACT_GAP | Acceptance TD5-01–36 | TRADING_DISTRIBUTION |
| REQ-SRC-MFG-UNIFY | PARTIALLY_COVERED | Unified manufacturing moment | MANUFACTURING |
| REQ-SRC-MFG-PROD | COVERED | Production/job work sheets | MANUFACTURING |
| REQ-SRC-MFG-POST | PARTIALLY_COVERED | Posting permissions | MANUFACTURING |
| REQ-SRC-MFG-ACCEPT | CONTRACT_GAP | Acceptance MFG81-01–30 | MANUFACTURING |
| REQ-SRC-RTL-INVAR | PARTIALLY_COVERED | Binding retail invariants | RETAIL_STORE |
| REQ-SRC-RTL-FAST | COVERED | Fast Sell | RETAIL_STORE |
| REQ-SRC-RTL-NOORD | NOT_APPLICABLE | No new orders/PO; historic recovery via D-03 | RETAIL_STORE |
| REQ-SRC-RTL-ACCEPT | CONTRACT_GAP | Acceptance RTL23-01–38 | RETAIL_STORE |
| REQ-SRC-MKT-TYPES | PARTIALLY_COVERED | Client vs Own campaign | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| REQ-SRC-MKT-QA | CONTRACT_GAP | Marketing QA-01–10 | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| REQ-SRC-MKT-WIDGETS | CONTRACT_GAP | 17 AN-* widgets | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| REQ-SRC-MKT-PERMS | PARTIALLY_COVERED | Roles & privilege matrix | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| REQ-SRC-MKT-ACCEPT | CONTRACT_GAP | Acceptance AT-01–40 / ATT-01–12 | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| REQ-TD-PULSE-FINANCE | COVERED | Pulse Finance | TRADING_DISTRIBUTION |
| REQ-TD-PULSE-ATTN | COVERED | Pulse Needs attention | TRADING_DISTRIBUTION |
| REQ-TD-PULSE-PAY | COVERED | Pulse Payment readiness | TRADING_DISTRIBUTION |
| REQ-TD-PULSE-TARGET | COVERED | Pulse Target & budget | TRADING_DISTRIBUTION |
| REQ-TD-PULSE-DIST | COVERED | Pulse Distribution overview | TRADING_DISTRIBUTION |
| REQ-TD-PULSE-ACT | COVERED | Pulse Recent activity | TRADING_DISTRIBUTION |
| REQ-TD-PULSE-GST | COVERED | Pulse GST position | TRADING_DISTRIBUTION |
| REQ-TD-MOM-ORDERS | COVERED | Moments Orders & commitments | TRADING_DISTRIBUTION |
| REQ-TD-MOM-STOCK | COVERED | Moments Stock & products | TRADING_DISTRIBUTION |
| REQ-TD-LIFE | COVERED | Life Business ecosystem | TRADING_DISTRIBUTION |
| REQ-TD-MEM | COVERED | Memory Business journey | TRADING_DISTRIBUTION |
| REQ-TD-QA-HUB | CONTRACT_GAP | Quick Adds hub | TRADING_DISTRIBUTION |
| REQ-TD-QA-QSALE | COVERED | Quick Sale | TRADING_DISTRIBUTION |
| REQ-TD-QA-ISALE | COVERED | Itemized Sale | TRADING_DISTRIBUTION |
| REQ-TD-QA-QPUR | COVERED | Quick Purchase | TRADING_DISTRIBUTION |
| REQ-TD-QA-IPUR | COVERED | Itemized Purchase | TRADING_DISTRIBUTION |
| REQ-TD-QA-COLLECT | COVERED | Collect money | TRADING_DISTRIBUTION |
| REQ-TD-QA-PAY | COVERED | Pay someone | TRADING_DISTRIBUTION |
| REQ-TD-QA-EXP | COVERED | Record expense | TRADING_DISTRIBUTION |
| REQ-TD-QA-CORD | COVERED | Customer order | TRADING_DISTRIBUTION |
| REQ-TD-QA-SORD | COVERED | Supplier order | TRADING_DISTRIBUTION |
| REQ-TD-QA-DISP | COVERED | Dispatch goods | TRADING_DISTRIBUTION |

*Showing 40 of 230 — full data in `registries/p17/`.*
