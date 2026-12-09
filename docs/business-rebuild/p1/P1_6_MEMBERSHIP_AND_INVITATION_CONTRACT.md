# P1.6 Membership and Invitation Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Membership states

{
  "schemaVersion": "1.0.0-draft",
  "baselineCommit": "7063dff8671734c70dfd16009b26a46626e46e36",
  "baselineTag": "business-rebuild-p0-complete",
  "phase": "P1.6",
  "states": [
    "invited",
    "active",
    "suspended",
    "removed"
  ],
  "transitions": [
    {
      "from": "invited",
      "to": "active",
      "event": "invite_accepted"
    },
    {
      "from": "active",
      "to": "suspended",
      "event": "membership_suspended"
    },
    {
      "from": "suspended",
      "to": "active",
      "event": "membership_reactivated"
    },
    {
      "from": "active",
      "to": "removed",
      "event": "access_revoked"
    },
    {
      "from": "suspended",
      "to": "removed",
      "event": "access_revoked"
    }
  ],
  "suspendedEffect": "Deny all sensitive writes; allow read per residual grants policy"
}

## Invitation states

{
  "schemaVersion": "1.0.0-draft",
  "baselineCommit": "7063dff8671734c70dfd16009b26a46626e46e36",
  "baselineTag": "business-rebuild-p0-complete",
  "phase": "P1.6",
  "states": [
    "draft",
    "sent",
    "accepted",
    "expired",
    "cancelled"
  ],
  "delivery": {
    "urlPattern": "https://momentra.tech/c/{code}",
    "tokenSingleUse": true,
    "binding": "intended_email_or_phone"
  },
  "transitions": [
    {
      "from": "draft",
      "to": "sent",
      "event": "invite_dispatched"
    },
    {
      "from": "sent",
      "to": "accepted",
      "event": "invite_accepted",
      "idempotent": true
    },
    {
      "from": "sent",
      "to": "expired",
      "event": "ttl_elapsed"
    },
    {
      "from": "sent",
      "to": "cancelled",
      "event": "invite_cancelled"
    }
  ]
}

Invites use `https://momentra.tech/c/{code}` — single-use, TTL, company-bound, audited.
