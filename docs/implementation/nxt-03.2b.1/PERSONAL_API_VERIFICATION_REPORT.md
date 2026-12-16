# PERSONAL_API_VERIFICATION_REPORT

**Package:** NXT-03.2B.1  
**Target:** rehearsal `momentra_wp_p21_test` on `127.0.0.1:55432`  
**Safety:** `MOMENTRA_REQUIRE_TEST_DB=1`, marker `momentra-local-disposable-wp-p21`  
**Identity:** `evidence/api/test_target_identity.json`

```
{
  "safetyOk": true,
  "host": "127.0.0.1",
  "port": 55432,
  "database": "momentra_wp_p21_test",
  "user": "momentra_test",
  "requireTestDb": "1",
  "instance": "momentra-local-disposable-wp-p21"
}
```

Workers stayed stopped. The original 498 PENDING database stayed unused during these tests.

## 1. `/v1/me` against the restored schema

Suite: `backend/api/tests/s7-account.test.ts`  
Log: `evidence/api/s7-account-me.log`

Profile routes that depend on V129 columns passed:

| Case | Result |
|---|---|
| GET `/v1/me` | 200 |
| PATCH `/v1/me` displayName | 200 |
| PATCH `/v1/me` birthYear 1990, locationText, consent | 200 |
| GET `/v1/me` bootstrap surfaces those fields | 200 |
| PATCH `/v1/me` birthYear 1800 | 400 |
| PATCH `/v1/me` clear birth year and location | 200 |
| GET `/v1/me/export` includes `birthYear` | 200 |

S7 totals: **9 pass / 1 fail of 10.**

The remaining S7 case is `DELETE /me performs principal-owned erasure`. It returned 500 because erasure writes `platform.user_device.push_token = NULL` while V033 still defines `push_token TEXT NOT NULL`. The same NOT NULL constraint exists on the original disposable schema. GET and PATCH `/v1/me` succeeded on the restored V129 columns. Erasure is outside the V129/V130 restore and was left unchanged.

## 2. V130 bill schema

After V130, `personal.bill` exists with the FKs, checks, and indexes recorded in the schema report.

Working-tree bill routes remain mounted:

- `GET/POST /v1/personal/bills`
- `GET/PATCH /v1/personal/bills/:billId`
- `POST /v1/personal/bills/:billId/mark-paid`

NXT-03.2 Personal backend acceptance includes `creates and reads Personal budgets and bills, and mark-paid uses the selected account` and that case passed on the restored schema. Evidence: `evidence/regression/nxt-03.2b.1-regression.log`

Table existence is schema proof. A passing 03.2 bill case shows the mounted routes can persist against V130. Bills and budgets remain a separate application workstream for product completeness, native surfaces, and any remaining contract gaps. This package does not declare bills functionality complete.

## 3. Verdict

`/v1/me` GET and PATCH work on the restored V129 schema. V130 provides the required bill table and constraints. Mounted bill routes were exercised by the existing 03.2 suite. Product-complete bills remain outside this restore.
