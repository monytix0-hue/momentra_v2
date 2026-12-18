# Business Planning & Targets — Report (NXT-B08)

## Status: BLOCKED (schema / command approval)

Industry packs (Trading, Retail, Manufacturing, Marketing) carry forward:

- Plan creation / revision
- Target definition (value, unit, period, owner)
- Source-backed progress
- Change a plan / Share update
- Historical target versions

### Existing support

| Layer | Finding |
|---|---|
| Schema | No durable company/Moment plan or target tables in approved FRDS for B08 scope |
| Commands | No `CreateBusinessPlan` / `ReviseBusinessTarget` / `PostBusinessUpdate` in verified OpenAPI |
| UI | Industry surfaces show gated placeholders; Save remains disabled |

### Policy

- Do **not** invent financial goals, production plans, or campaign targets for empty widgets.
- Changing a target must never rewrite actual financial or production history (when implemented).
- Progress must connect to authoritative operational records only.

Minimum required DDL + commands are listed once in `CONSOLIDATED_SCHEMA_COMMAND_APPROVAL_PACKAGE.md`. No migration executed in B08.
