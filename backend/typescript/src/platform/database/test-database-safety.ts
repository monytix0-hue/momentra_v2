/**
 * WP-P2.1A — Fail-closed preflight for disposable test databases.
 *
 * Never log credentials or full connection URLs.
 */
export const APPROVED_TEST_DB_NAME = 'momentra_wp_p21_test';
export const APPROVED_TEST_HOSTS = new Set(['127.0.0.1', 'localhost', 'momentra-test-postgres']);
export const APPROVED_TEST_PORTS = new Set([55432, 5432]);

export type TestDatabaseSafetyResult =
  | { ok: true; host: string; port: number; database: string }
  | { ok: false; reason: string };

function redactReason(reason: string): string {
  return reason.replace(/:[^:@/]+@/g, ':***@');
}

/** Parse without printing secrets. */
export function parseDatabaseUrlIdentity(connectionString: string): {
  host: string;
  port: number;
  database: string;
  protocol: string;
} {
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('Invalid database connection string (unparseable)');
  }
  const database = decodeURIComponent(url.pathname.replace(/^\//, '') || '');
  const port = url.port ? parseInt(url.port, 10) : 5432;
  return {
    host: url.hostname,
    port,
    database,
    protocol: url.protocol.replace(/:$/, ''),
  };
}

export function evaluateTestDatabaseSafety(connectionString: string): TestDatabaseSafetyResult {
  if (!connectionString || !connectionString.trim()) {
    return { ok: false, reason: 'empty_connection_string' };
  }
  let identity: ReturnType<typeof parseDatabaseUrlIdentity>;
  try {
    identity = parseDatabaseUrlIdentity(connectionString);
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : 'parse_failed' };
  }

  const host = identity.host.toLowerCase();
  if (host.includes('supabase') || host.includes('pooler.supabase') || host.endsWith('.supabase.com')) {
    return { ok: false, reason: 'remote_supabase_rejected' };
  }
  if (host.includes('amazonaws.com') || host.includes('neon.tech') || host.includes('azure.com')) {
    return { ok: false, reason: 'remote_cloud_host_rejected' };
  }
  if (!APPROVED_TEST_HOSTS.has(host)) {
    return { ok: false, reason: `host_not_approved:${host}` };
  }
  // Host-published compose maps 55432→5432; in-network container uses 5432.
  if (host === '127.0.0.1' || host === 'localhost') {
    if (identity.port !== 55432) {
      return { ok: false, reason: `loopback_port_not_approved:${identity.port}` };
    }
  } else if (host === 'momentra-test-postgres') {
    if (identity.port !== 5432) {
      return { ok: false, reason: `container_port_not_approved:${identity.port}` };
    }
  }
  if (identity.database !== APPROVED_TEST_DB_NAME) {
    return { ok: false, reason: `database_name_not_approved:${identity.database || '(empty)'}` };
  }
  if (identity.protocol !== 'postgres' && identity.protocol !== 'postgresql') {
    return { ok: false, reason: `protocol_not_approved:${identity.protocol}` };
  }
  return {
    ok: true,
    host: identity.host,
    port: identity.port,
    database: identity.database,
  };
}

export function assertTestDatabaseSafe(connectionString: string): {
  host: string;
  port: number;
  database: string;
} {
  const result = evaluateTestDatabaseSafety(connectionString);
  if (!result.ok) {
    throw new Error(
      redactReason(
        `Test database safety guard refused connection (${result.reason}). ` +
          `Set MOMENTRA_TEST_DATABASE_URL to the disposable local instance only.`
      )
    );
  }
  return { host: result.host, port: result.port, database: result.database };
}

export function isTestDatabaseModeRequested(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.MOMENTRA_REQUIRE_TEST_DB === '1' || env.MOMENTRA_REQUIRE_TEST_DB === 'true';
}

export function resolveTestDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  if (!isTestDatabaseModeRequested(env)) {
    throw new Error('MOMENTRA_REQUIRE_TEST_DB must be 1/true to resolve a test database URL');
  }
  const url = env.MOMENTRA_TEST_DATABASE_URL?.trim();
  if (!url) {
    throw new Error('MOMENTRA_REQUIRE_TEST_DB=1 requires MOMENTRA_TEST_DATABASE_URL');
  }
  assertTestDatabaseSafe(url);
  return url;
}
