# RETAIL_REMAINING_BLOCKERS — NXT-B05

| ID | Blocker | Impact | Suggested resolution |
|---|---|---|---|
| B05-H1 | Sale-linked `SALE_ISSUE` without customer order | Fast Sell / itemized handover cannot reduce stock atomically | Approved command/schema (not AdjustStock; not CreateCustomerOrder) |
| B05-H2 | Deferred handover recovery | V6 notes product decision still required | Product approval before release |
| B05-A1 | A059 lockscreen / interactive visual | Visual fidelity NOT_EXECUTED | Authorized unlock or emulator evidence |
| B05-I1 | No macOS xcodebuild in this environment | iOS runtime NOT_EXECUTED | Build on Mac CI / local Mac |
| B05-M1 | Memory product/channel analytics | Itemization coverage UI only | Authoritative projection filters for amount-only vs itemized |
| B05-P1 | Purchase receipt / partial pay full journey | Purchase integrity PARTIAL | Extend disposable E2E fixture |
| B05-R1 | Retail-specific return compositions | Uses shared ReturnGoods forms | Retail UX polish vs V2.3 HTML |
| B05-T1 | Plans/targets | Remain gated (B04.3 approval package) | No simulated success |

Trading Gate A remains PASS. Trading overall remains PARTIAL — not relabeled COMPLETE.


## Superseded by B05.1
Sale-linked SALE_ISSUE implemented via RecordSale.physicalHandover (see docs/implementation/nxt-b05.1/).
