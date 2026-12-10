# WP-P3.1 — Scope Matrix

| Requirement class | Classification | Notes |
|---|---|---|
| Journal tables entry/line | IMPLEMENT_NOW | V113 |
| Double-entry balance invariant | IMPLEMENT_NOW | App + deferred trigger |
| Decimal-safe amounts | IMPLEMENT_NOW | parseMoneyDecimal NUMERIC(19,4) |
| Immutability scaffolding | IMPLEMENT_NOW | No update/delete APIs; reversal FK |
| Source uniqueness | IMPLEMENT_NOW | uq company+source_command_id |
| Chart of accounts | DEFERRED | WP-P3.2 |
| Operational posting commands | BLOCKED | Not authorized |
| Public journal write routes | NOT_APPLICABLE | Intentionally absent |
| Tax/FX settlement | DEFERRED | D-10 / REL-STAT-01 preserved |
| Account FK | BLOCKED | account_code TEXT until WP-P3.2 |
