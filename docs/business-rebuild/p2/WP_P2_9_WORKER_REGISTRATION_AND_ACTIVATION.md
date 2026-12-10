# WP-P2.9 Worker Registration and Activation

| Worker | Subscription (freeze) | Production enabled | Test |
|---|---|---|---|
| outbox-dispatcher | OUTBOX_DISPATCH | No (REL-PROD-HOLD-01) | Local claim/publish verified |
| projection-worker | biz.v1.* | No | Existing bounded ack only |
| analytics-worker | finance/inventory/… | No | N/A |
| notification-worker | approvals/… | No | N/A |
| memory-worker | stories/activity | No | N/A |
| scheduler | 10 jobs | No (`BIZ_SCHEDULERS_ENABLED=0`) | N/A |

Service identity: `momentra-biz-worker` (does not impersonate Owner/Admin/Finance/requester).
Gates: `BIZ_WORKERS_PRODUCTION_ENABLED` default off; `BIZ_OUTBOX_TEST_CONSUMER` for isolated tests only.
