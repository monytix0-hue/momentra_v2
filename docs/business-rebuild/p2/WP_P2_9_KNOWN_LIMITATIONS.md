# WP-P2.9 Known Limitations

1. Production workers/schedulers disabled (REL-PROD-HOLD-01 OPEN).
2. Optional biz-* queues unprovisioned (ENG-P14-04).
3. 121−foundation events remain DEFINED-only.
4. Projections/metrics/widgets not implemented.
5. ENG-P14-03 full OpenAPI merge of future ops deferred.
6. D-12 extended approval dimensions deferred.
7. `ApprovalRequestsStaled` is extension evidence (not freeze-registered).
8. Disposable DB missing `birth_year` breaks some `/v1/me` paths (classified separately).
9. BullMQ connections may keep the Node event loop alive; tests use `--test-force-exit`.
