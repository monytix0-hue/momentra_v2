# P1.4 Worker Subscription Matrix
| Worker | Path hint | Subscribes |
|---|---|---|
| projection-worker | backend/workers/projection-worker | ['biz.v1.*'] |
| analytics-worker | backend/workers/analytics-worker | ['biz.v1.finance.*', 'biz.v1.inventory.*', 'biz.v1.mfg.*', 'biz.v1.marketing.*', 'biz.v1.orders.*'] |
| notification-worker | backend/workers/notification-worker | ['biz.v1.approvals.*', 'biz.v1.finance.*', 'biz.v1.inventory.*', 'biz.v1.transfer.*', 'biz.v1.mfg.*', 'biz.v1.marketing.*'] |
| memory-worker | backend/workers/memory-worker | ['biz.v1.stories.*', 'biz.v1.activity.*'] |
| scheduler | backend/workers/scheduler | scheduled_eval_jobs |
| fastapi-ai | backend/python/fastapi-ai | memory-worker|analytics-insight-jobs |

No active subscriptions in P1.4.
