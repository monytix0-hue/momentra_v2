# WP-P2.1 Known Limitations (post WP-P2.1A)

1. Three Personal failures remain **pre-existing** (reproduced on frozen baseline and current tree). Not repaired in WP-P2.1.
2. No repository `lint` npm script — lint reported NOT_APPLICABLE.
3. OpenAPI not updated for `/v1/biz` (deferred).
4. Local test DB requires Docker; compose binds loopback only.
5. `uuid-ossp` provided via disposable init SQL (hosted/Supabase parity).
6. Offline storage spike / WP-OFF-02 / WP-OFF-03 still deferred.
7. Feature flag opt-in does not unlock Business operations in WP-P2.1.
