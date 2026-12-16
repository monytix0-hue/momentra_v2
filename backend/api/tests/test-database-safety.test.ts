/**
 * WP-P2.1A / WP-P2.2 — Test database safety guard (no network connections).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  APPROVED_TEST_DB_NAME,
  APPROVED_TEST_INSTANCE_ID,
  APPROVED_TEST_MARKER_ID,
  assertTestDatabaseSafe,
  evaluateDisposableMarkerIdentity,
  evaluateTestDatabaseSafety,
  isTestDatabaseModeRequested,
  resolveApprovedTestInstanceId,
  resolveTestDatabaseUrl,
} from '../src/platform/database/test-database-safety';

describe('WP-P2.1A/P2.2 test database safety guard', () => {
  it('accepts the approved loopback disposable URL', () => {
    const url = `postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/${APPROVED_TEST_DB_NAME}`;
    const result = evaluateTestDatabaseSafety(url);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.host, '127.0.0.1');
      assert.equal(result.port, 55432);
      assert.equal(result.database, APPROVED_TEST_DB_NAME);
    }
    assert.doesNotThrow(() => assertTestDatabaseSafe(url));
  });

  it('accepts the compose service hostname on container port 5432', () => {
    const url = `postgresql://momentra_test:x@momentra-test-postgres:5432/${APPROVED_TEST_DB_NAME}`;
    const result = evaluateTestDatabaseSafety(url);
    assert.equal(result.ok, true);
  });

  it('rejects remote Supabase pooler URLs without connecting', () => {
    const url =
      'postgresql://postgres.abc:secret@aws-1-ap-south-1.pooler.supabase.com:6543/postgres';
    const result = evaluateTestDatabaseSafety(url);
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.reason, /supabase|remote/i);
    assert.throws(() => assertTestDatabaseSafe(url));
  });

  it('rejects wrong database name even on loopback', () => {
    const url = 'postgresql://momentra_test:x@127.0.0.1:55432/postgres';
    const result = evaluateTestDatabaseSafety(url);
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.reason, /database_name_not_approved/);
  });

  it('rejects approved host/db with non-test username (independent identity)', () => {
    const url = `postgresql://postgres:x@127.0.0.1:55432/${APPROVED_TEST_DB_NAME}`;
    const result = evaluateTestDatabaseSafety(url);
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.reason, /user_not_approved/);
  });

  it('rejects loopback on non-approved published port', () => {
    const url = `postgresql://momentra_test:x@127.0.0.1:5432/${APPROVED_TEST_DB_NAME}`;
    const result = evaluateTestDatabaseSafety(url);
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.reason, /loopback_port_not_approved/);
  });

  it('requires MOMENTRA_REQUIRE_TEST_DB and instance id to resolve the test URL', () => {
    const prevReq = process.env.MOMENTRA_REQUIRE_TEST_DB;
    const prevUrl = process.env.MOMENTRA_TEST_DATABASE_URL;
    const prevInstance = process.env.MOMENTRA_TEST_DB_INSTANCE_ID;
    try {
      delete process.env.MOMENTRA_REQUIRE_TEST_DB;
      assert.equal(isTestDatabaseModeRequested(), false);
      assert.throws(() => resolveTestDatabaseUrl());

      process.env.MOMENTRA_REQUIRE_TEST_DB = '1';
      delete process.env.MOMENTRA_TEST_DATABASE_URL;
      assert.throws(() => resolveTestDatabaseUrl());

      process.env.MOMENTRA_TEST_DATABASE_URL =
        'postgresql://u:p@aws-1-ap-south-1.pooler.supabase.com:6543/postgres';
      assert.throws(() => resolveTestDatabaseUrl());

      process.env.MOMENTRA_TEST_DATABASE_URL = `postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/${APPROVED_TEST_DB_NAME}`;
      delete process.env.MOMENTRA_TEST_DB_INSTANCE_ID;
      assert.throws(() => resolveTestDatabaseUrl());

      process.env.MOMENTRA_TEST_DB_INSTANCE_ID = 'wrong-instance';
      assert.throws(() => resolveTestDatabaseUrl());

      process.env.MOMENTRA_TEST_DB_INSTANCE_ID = APPROVED_TEST_INSTANCE_ID;
      assert.equal(resolveTestDatabaseUrl().includes('55432'), true);
    } finally {
      if (prevReq === undefined) delete process.env.MOMENTRA_REQUIRE_TEST_DB;
      else process.env.MOMENTRA_REQUIRE_TEST_DB = prevReq;
      if (prevUrl === undefined) delete process.env.MOMENTRA_TEST_DATABASE_URL;
      else process.env.MOMENTRA_TEST_DATABASE_URL = prevUrl;
      if (prevInstance === undefined) delete process.env.MOMENTRA_TEST_DB_INSTANCE_ID;
      else process.env.MOMENTRA_TEST_DB_INSTANCE_ID = prevInstance;
    }
  });

  it('rejects missing disposable marker without connecting remotely', () => {
    const result = evaluateDisposableMarkerIdentity(null, APPROVED_TEST_INSTANCE_ID);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.reason, 'disposable_marker_missing');
  });

  it('rejects incorrect disposable instance identity', () => {
    const result = evaluateDisposableMarkerIdentity(
      { id: APPROVED_TEST_MARKER_ID, instance_id: 'forged-instance', purpose: 'x' },
      APPROVED_TEST_INSTANCE_ID
    );
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.reason, 'disposable_instance_mismatch');
  });

  it('rejects matching connection params conceptual gap: marker required beyond URL', () => {
    // URL can be approved while marker is absent — destructive ops must still fail.
    const urlOk = evaluateTestDatabaseSafety(
      `postgresql://momentra_test:x@127.0.0.1:55432/${APPROVED_TEST_DB_NAME}`
    );
    assert.equal(urlOk.ok, true);
    const markerMissing = evaluateDisposableMarkerIdentity(null, APPROVED_TEST_INSTANCE_ID);
    assert.equal(markerMissing.ok, false);
  });

  it('accepts valid disposable marker + approved instance id', () => {
    const result = evaluateDisposableMarkerIdentity(
      {
        id: APPROVED_TEST_MARKER_ID,
        instance_id: APPROVED_TEST_INSTANCE_ID,
        purpose: 'disposable-local-regression-only',
      },
      APPROVED_TEST_INSTANCE_ID
    );
    assert.equal(result.ok, true);
    assert.equal(resolveApprovedTestInstanceId({ MOMENTRA_TEST_DB_INSTANCE_ID: APPROVED_TEST_INSTANCE_ID }), APPROVED_TEST_INSTANCE_ID);
  });
});
