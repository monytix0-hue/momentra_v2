# WP-P2.2 Disposable Database Identity

## Mechanism

Positive identity for destructive/test ops requires **all** of:

1. `MOMENTRA_REQUIRE_TEST_DB=1`
2. Approved URL identity (host/port/`momentra_wp_p21_test`/`momentra_test`)
3. `MOMENTRA_TEST_DB_INSTANCE_ID=momentra-local-disposable-wp-p21`
4. Provisioning marker `public.momentra_disposable_test_marker` with matching `instance_id`

Marker lives in `public` (outside schemas dropped by reset).  
Created **only** by compose init / `wp-p21a-local-db.sh ensure-marker` against the named compose service — **not** by migrate/reset on arbitrary matching URLs.

## Tests (no remote connections)

Safety suite covers: remote rejection, missing marker, wrong instance, URL-ok-but-marker-missing, valid disposable instance. **11 PASS**.
