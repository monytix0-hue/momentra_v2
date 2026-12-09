/**
 * WP-P2.1A — Test database safety guard (no network connections).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  APPROVED_TEST_DB_NAME,
  assertTestDatabaseSafe,
  evaluateTestDatabaseSafety,
  isTestDatabaseModeRequested,
  resolveTestDatabaseUrl,
} from '../src/platform/database/test-database-safety';

describe('WP-P2.1A test database safety guard', () => {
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

  it('rejects loopback on non-approved published port', () => {
    const url = `postgresql://momentra_test:x@127.0.0.1:5432/${APPROVED_TEST_DB_NAME}`;
    const result = evaluateTestDatabaseSafety(url);
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.reason, /loopback_port_not_approved/);
  });

  it('requires MOMENTRA_REQUIRE_TEST_DB to resolve the test URL', () => {
    const prevReq = process.env.MOMENTRA_REQUIRE_TEST_DB;
    const prevUrl = process.env.MOMENTRA_TEST_DATABASE_URL;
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
      assert.equal(resolveTestDatabaseUrl().includes('55432'), true);
    } finally {
      if (prevReq === undefined) delete process.env.MOMENTRA_REQUIRE_TEST_DB;
      else process.env.MOMENTRA_REQUIRE_TEST_DB = prevReq;
      if (prevUrl === undefined) delete process.env.MOMENTRA_TEST_DATABASE_URL;
      else process.env.MOMENTRA_TEST_DATABASE_URL = prevUrl;
    }
  });
});
