/**
 * WP-P2.1A / WP-P2.2 — Fail-closed preflight for disposable test databases.
 *
 * Never log credentials or full connection URLs.
 *
 * Positive disposable identity requires:
 * 1) Approved URL identity (host/port/db/user)
 * 2) Explicit MOMENTRA_REQUIRE_TEST_DB
 * 3) Provisioning-time marker row in public (outside reset schemas)
 * 4) Marker instance_id matching MOMENTRA_TEST_DB_INSTANCE_ID
 *
 * The marker is created only by disposable provisioning (compose init /
 * wp-p21a-local-db.sh ensure-marker), never by migrate/reset merely because
 * connection parameters match.
 */
export const APPROVED_TEST_DB_NAME = 'momentra_wp_p21_test';
export const APPROVED_TEST_DB_USER = 'momentra_test';
export const APPROVED_TEST_HOSTS = new Set(['127.0.0.1', 'localhost', 'momentra-test-postgres']);
export const APPROVED_TEST_PORTS = new Set([55432, 5432]);
/** Marker primary key (stable). */
export const APPROVED_TEST_MARKER_ID = 'momentra_wp_p21_test';
/**
 * Provisioning identity written only by disposable compose/init helpers.
 * Must match env MOMENTRA_TEST_DB_INSTANCE_ID for destructive/test ops.
 */
export const APPROVED_TEST_INSTANCE_ID = 'momentra-local-disposable-wp-p21';

export type TestDatabaseSafetyResult =
  | { ok: true; host: string; port: number; database: string; user: string }
  | { ok: false; reason: string };

export type DisposableMarkerRow = {
  id?: unknown;
  instance_id?: unknown;
  purpose?: unknown;
} | null;

function redactReason(reason: string): string {
  return reason.replace(/:[^:@/]+@/g, ':***@');
}

/** Parse without printing secrets. */
export function parseDatabaseUrlIdentity(connectionString: string): {
  host: string;
  port: number;
  database: string;
  user: string;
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
    user: decodeURIComponent(url.username || ''),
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
  // Username is an independent identity signal (not only host/port/dbname).
  if (identity.user !== APPROVED_TEST_DB_USER) {
    return { ok: false, reason: `user_not_approved:${identity.user || '(empty)'}` };
  }
  if (identity.protocol !== 'postgres' && identity.protocol !== 'postgresql') {
    return { ok: false, reason: `protocol_not_approved:${identity.protocol}` };
  }
  return {
    ok: true,
    host: identity.host,
    port: identity.port,
    database: identity.database,
    user: identity.user,
  };
}

export function assertTestDatabaseSafe(connectionString: string): {
  host: string;
  port: number;
  database: string;
  user: string;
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
  return {
    host: result.host,
    port: result.port,
    database: result.database,
    user: result.user,
  };
}

export function resolveApprovedTestInstanceId(env: NodeJS.ProcessEnv = process.env): string {
  const id = env.MOMENTRA_TEST_DB_INSTANCE_ID?.trim();
  if (!id) {
    throw new Error(
      'MOMENTRA_TEST_DB_INSTANCE_ID is required for disposable test DB operations'
    );
  }
  if (id !== APPROVED_TEST_INSTANCE_ID) {
    throw new Error('MOMENTRA_TEST_DB_INSTANCE_ID does not match approved disposable instance');
  }
  return id;
}

/**
 * Pure evaluation of the provisioning marker (no DB I/O).
 * Matching URL params alone are insufficient without a valid marker+instance.
 */
export function evaluateDisposableMarkerIdentity(
  marker: DisposableMarkerRow,
  expectedInstanceId: string
): { ok: true } | { ok: false; reason: string } {
  if (!marker) {
    return { ok: false, reason: 'disposable_marker_missing' };
  }
  if (marker.id !== APPROVED_TEST_MARKER_ID) {
    return { ok: false, reason: `disposable_marker_id_mismatch` };
  }
  if (marker.instance_id !== expectedInstanceId) {
    return { ok: false, reason: `disposable_instance_mismatch` };
  }
  if (expectedInstanceId !== APPROVED_TEST_INSTANCE_ID) {
    return { ok: false, reason: `disposable_instance_not_approved` };
  }
  return { ok: true };
}

/**
 * Post-connect identity check: database name + role + provisioning marker.
 * Call after opening a pool client; never log connection strings.
 * Does not create the marker.
 */
export async function assertConnectedTestDatabaseIdentity(
  query: {
    query: (sql: string, params?: unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>;
  },
  env: NodeJS.ProcessEnv = process.env
): Promise<void> {
  const expectedInstanceId = resolveApprovedTestInstanceId(env);
  const db = await query.query(`SELECT current_database() AS db, current_user AS usr`);
  const row = db.rows[0];
  if (!row || row.db !== APPROVED_TEST_DB_NAME) {
    throw new Error(`Connected database identity mismatch (expected disposable test db)`);
  }
  if (row.usr !== APPROVED_TEST_DB_USER) {
    throw new Error(`Connected role identity mismatch (expected disposable test role)`);
  }

  let marker: DisposableMarkerRow = null;
  try {
    const markerRes = await query.query(
      `SELECT id, instance_id, purpose
       FROM public.momentra_disposable_test_marker
       WHERE id = $1`,
      [APPROVED_TEST_MARKER_ID]
    );
    marker = (markerRes.rows[0] as DisposableMarkerRow) ?? null;
  } catch {
    throw new Error(`Disposable test marker missing — refusing destructive/test DB operations`);
  }

  const evaluated = evaluateDisposableMarkerIdentity(marker, expectedInstanceId);
  if (!evaluated.ok) {
    throw new Error(
      `Disposable test identity refused (${evaluated.reason}) — refusing destructive/test DB operations`
    );
  }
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
  // Instance id is required whenever test mode is used (not only after connect).
  resolveApprovedTestInstanceId(env);
  return url;
}

/**
 * True whenever the caller signaled disposable test-DB targeting (via flag or env).
 * When true, migration/reset scripts MUST NOT load production `.env` files and MUST
 * never fall back to DATABASE_URL / DATABASE_URL_DIRECT.
 */
export function isExplicitTestTargetMode(
  env: NodeJS.ProcessEnv = process.env,
  argv: readonly string[] = []
): boolean {
  return (
    isTestDatabaseModeRequested(env) ||
    Boolean(env.MOMENTRA_TEST_DATABASE_URL?.trim()) ||
    Boolean(env.MOMENTRA_TEST_DB_INSTANCE_ID?.trim()) ||
    argv.includes('--test-db')
  );
}

/**
 * Resolve migration/reset connection target with fail-closed test isolation.
 * - Explicit disposable test URL takes precedence over DATABASE_URL / DATABASE_URL_DIRECT.
 * - Missing test config fails closed (never falls back to remote/production URL).
 * - ALLOW_DESTRUCTIVE_V103=1 is always refused.
 * - Production mode (no test flags/vars) preserves DATABASE_URL_DIRECT ?? DATABASE_URL.
 */
export function resolveMigratorTarget(
  env: NodeJS.ProcessEnv = process.env,
  argv: readonly string[] = []
): { testMode: boolean; dbUrl: string } {
  if (env.ALLOW_DESTRUCTIVE_V103 === '1') {
    throw new Error('Refusing migrations while ALLOW_DESTRUCTIVE_V103=1 (V103 forbidden)');
  }
  if (isExplicitTestTargetMode(env, argv)) {
    const url = env.MOMENTRA_TEST_DATABASE_URL?.trim();
    if (!url) {
      throw new Error(
        'Test database mode requires explicit MOMENTRA_TEST_DATABASE_URL (remote/DATABASE_URL fallback prohibited)'
      );
    }
    assertTestDatabaseSafe(url);
    resolveApprovedTestInstanceId(env);
    return { testMode: true, dbUrl: url };
  }
  const dbUrl = env.DATABASE_URL_DIRECT?.trim() || env.DATABASE_URL?.trim();
  if (!dbUrl) {
    throw new Error('DATABASE_URL_DIRECT or DATABASE_URL required');
  }
  return { testMode: false, dbUrl };
}
