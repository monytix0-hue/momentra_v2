# P1.6 Approval Lifecycle Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## State machine

{
  "schemaVersion": "1.0.0-draft",
  "baselineCommit": "7063dff8671734c70dfd16009b26a46626e46e36",
  "baselineTag": "business-rebuild-p0-complete",
  "phase": "P1.6",
  "states": [
    "draft",
    "submitted",
    "approved",
    "rejected",
    "withdrawn",
    "stale",
    "executed"
  ],
  "transitions": [
    {
      "from": "draft",
      "to": "submitted",
      "event": "ApprovalSubmitted"
    },
    {
      "from": "submitted",
      "to": "approved",
      "event": "ApprovalApproved"
    },
    {
      "from": "submitted",
      "to": "rejected",
      "event": "ApprovalRejected"
    },
    {
      "from": "submitted",
      "to": "withdrawn",
      "event": "ApprovalWithdrawn"
    },
    {
      "from": "approved",
      "to": "stale",
      "event": "source_or_policy_changed"
    },
    {
      "from": "approved",
      "to": "executed",
      "event": "command_executed"
    }
  ]
}

Events align with `biz.v1.approvals.*` domain events (P1.4).
