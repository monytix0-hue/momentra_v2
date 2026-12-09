# P1.7A-F Emergency Notification Gating

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A-F design-only closure — `runtimeTestsExecuted=0`.  
**Exit posture:** PASS — FINAL DECISIONS LOCKED — READY FOR P1.8

> Inputs preserved: `registries/p17a-closure/` and `registries/p17a/` diagnostics. Deliverables in `registries/p17af/`.

## DEC-P17A-EG-NOTIFY-GATING (Option B)

**activationEnabled:** `False` — runtime EG activation remains disabled in design closure.

### Rules

- Admin consent and independent platform authorization required before activation
- Owner notification obligation MUST be persisted atomically in same transaction as grant ACTIVE transition
- External delivery MUST NOT gate ACTIVE state
- Failed obligation persist MUST block activation (fail-closed)
- Retry dedupe monitor escalate delivery after activation
- Termination MUST NOT wait for delivery; create durable termination notify obligation
- Access fail-closed if obligation record missing or corrupt

### Delivery state machine (derived)

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> PROCESSING
  PROCESSING --> DELIVERED
  PROCESSING --> RETRY_WAIT
  RETRY_WAIT --> PROCESSING
  PROCESSING --> DELIVERY_FAILED
  DELIVERY_FAILED --> ESCALATION_REQUIRED
  DELIVERY_FAILED --> RETRY_WAIT
```

States: PENDING, PROCESSING, DELIVERED, RETRY_WAIT, DELIVERY_FAILED, ESCALATION_REQUIRED. Delivery state does not block termination.
