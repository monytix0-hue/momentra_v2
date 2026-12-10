# WP-P2.8-C Canonical Acceptance Matrix

| ID | Status | Evidence |
|---|---|---|
| AT-CMD-ConfigureApprovalPolicy | PASS | foundation + checkpoint |
| AT-CMD-SubmitApprovalRequest | PASS | foundation + checkpoint |
| AT-CMD-ApproveRequest | PASS | foundation + checkpoint |
| AT-CMD-RejectRequest | PASS | foundation + checkpoint |
| AT-CMD-WithdrawApprovalRequest | PASS | foundation |
| SEC-P16-ATC-026 threshold match | PASS | foundation gate |
| SEC-P16-ATC-027 rule conflict | PASS | checkpoint ambiguous |
| SEC-P16-ATC-029/05 independence | PASS | foundation + checkpoint |
| SEC-P16-ATC-030 payload modification | PASS | checkpoint immutable |
| AT-CMD-ApproveStockRequest / production / creative | DEFERRED | fail-closed engines |
| AT-P12-25 stock bypass | DEFERRED | inventory engine |
| approved→executed | DEFERRED | not wired |

Assigned executable lifecycle ATCs executed and passed. Future finance/inventory ATCs not marked PASS.
