# P1.6A Independent Approval Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.6A design-only — no runtime authorization, emergency access, routes, or migrations.

## Policy (SEC-P16-05)

| Rule | Value |
|---|---|
| Independent approver required | True |
| Submitter cannot approve | True |
| Owner self-approval exception | False |
| Single-owner exception | False |
| Same user / different sessions | Insufficient for independence |

## Single-owner companies

Approval-required operations without a second eligible approver remain **pending or blocked** — no auto-approve.

## P1.5A interaction

Unknown-cost acknowledgement (**ENG-P14-02**) does not replace independent approval.

Canonical: `registries/p16a/independent-approval-policy.json`, `registries/p16/approval-policy-registry.json`.
