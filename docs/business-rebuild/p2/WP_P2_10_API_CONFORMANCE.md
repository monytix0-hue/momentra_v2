# WP-P2.10 API Conformance

| Surface | Status |
|---|---|
| `/v1/biz/*` | IMPLEMENTED |
| `/api/v1/biz/*` | COMPATIBILITY (parity with /v1) |
| Shared `/v1/biz/commands` | IMPLEMENTED |
| Company / Moment / master / approval routes | IMPLEMENTED (foundation set) |
| `/v1/business/*` | QUARANTINED (501/404) |
| Finance / inventory routes | UNAVAILABLE (0 registered) |
| Worker / admin Business ops | NOT EXPOSED on /v1/biz |
| ENG-P14-03 OpenAPI merge | VERIFY_EXISTING / schedule-bound — docs may lag; runtime is authority |

OpenAPI may still describe broader surfaces; **runtime registration** is the executable contract for P2 exit.
