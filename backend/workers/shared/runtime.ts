/**
 * Fail-closed worker runtime for isolated recovery.
 * Loads production backend/.env only when disposable test-database mode is off.
 * Isolated recovery requires test-database identity and local Redis.
 */
import dotenv from 'dotenv';
import path from 'path';
import {
  assertConnectedTestDatabaseIdentity,
  isTestDatabaseModeRequested,
  parseDatabaseUrlIdentity,
  resolveTestDatabaseUrl,
} from '../../api/src/platform/database/test-database-safety';

export class WorkerRuntimeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WorkerRuntimeError';
  }
}

export type WorkerRuntimeOptions = {
  worker: string;
  requireRedis: boolean;
};

export type WorkerRuntimeIdentity = {
  worker: string;
  isolation: boolean;
  testDatabaseMode: boolean;
  databaseHost: string;
  databasePort: number;
  databaseName: string;
  databaseUser: string;
  redisHost: string | null;
  redisPort: number | null;
};

function isolationRequested(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.MOMENTRA_WORKER_ISOLATION === '1' || env.MOMENTRA_WORKER_ISOLATION === 'true';
}

function requireIsolatedRedisPort(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.MOMENTRA_WORKER_REDIS_PORT?.trim();
  if (!raw) {
    throw new WorkerRuntimeError('MOMENTRA_WORKER_REDIS_PORT is required for isolated worker Redis');
  }
  const port = parseInt(raw, 10);
  if (!Number.isInteger(port) || port <= 0) {
    throw new WorkerRuntimeError('MOMENTRA_WORKER_REDIS_PORT must be a positive integer');
  }
  if (port === 6379) {
    throw new WorkerRuntimeError('Redis port 6379 is not an isolated Momentra worker Redis');
  }
  return port;
}

export function parseRedisIdentity(redisUrl: string): { host: string; port: number } {
  let url: URL;
  try {
    url = new URL(redisUrl);
  } catch {
    throw new WorkerRuntimeError('REDIS_URL is unparseable');
  }
  if (url.protocol !== 'redis:' && url.protocol !== 'rediss:') {
    throw new WorkerRuntimeError(`REDIS_URL protocol is not redis: ${url.protocol}`);
  }
  const host = url.hostname.toLowerCase();
  const port = url.port ? parseInt(url.port, 10) : 6379;
  return { host, port };
}

export function assertIsolatedRedisUrl(redisUrl: string, env: NodeJS.ProcessEnv = process.env): {
  host: string;
  port: number;
} {
  const identity = parseRedisIdentity(redisUrl);
  if (identity.host !== '127.0.0.1' && identity.host !== 'localhost') {
    throw new WorkerRuntimeError(`Redis host is not local disposable: ${identity.host}`);
  }
  const expectedPort = requireIsolatedRedisPort(env);
  if (identity.port !== expectedPort) {
    throw new WorkerRuntimeError(
      `Redis port ${identity.port} does not match isolated MOMENTRA_WORKER_REDIS_PORT ${expectedPort}`
    );
  }
  return identity;
}

/** Load backend/.env only outside disposable test-database mode. */
export function loadWorkerEnv(env: NodeJS.ProcessEnv = process.env): void {
  if (isTestDatabaseModeRequested(env) || isolationRequested(env)) {
    return;
  }
  dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
}

export function resolveWorkerDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  if (isolationRequested(env) && !isTestDatabaseModeRequested(env)) {
    throw new WorkerRuntimeError(
      'MOMENTRA_WORKER_ISOLATION=1 requires MOMENTRA_REQUIRE_TEST_DB=1'
    );
  }
  if (isTestDatabaseModeRequested(env)) {
    return resolveTestDatabaseUrl(env);
  }
  throw new WorkerRuntimeError(
    'Worker startup requires MOMENTRA_REQUIRE_TEST_DB=1 and a disposable test database URL'
  );
}

/** Snapshot isolated targets before config.ts dotenv override can rewrite process env. */
export function snapshotIsolatedProcessEnv(env: NodeJS.ProcessEnv = process.env): Record<string, string> {
  const keys = [
    'MOMENTRA_WORKER_ISOLATION',
    'MOMENTRA_REQUIRE_TEST_DB',
    'MOMENTRA_TEST_DATABASE_URL',
    'MOMENTRA_TEST_DB_INSTANCE_ID',
    'MOMENTRA_WORKER_REDIS_PORT',
    'REDIS_URL',
    'DATABASE_URL',
    'DATABASE_URL_DIRECT',
  ];
  const snap: Record<string, string> = {};
  for (const key of keys) {
    const value = env[key];
    if (typeof value === 'string' && value.length > 0) snap[key] = value;
  }
  return snap;
}

export function restoreIsolatedProcessEnv(snap: Record<string, string>): void {
  for (const [key, value] of Object.entries(snap)) {
    process.env[key] = value;
  }
}

export function bootWorkerRuntime(opts: WorkerRuntimeOptions): WorkerRuntimeIdentity {
  loadWorkerEnv();
  if (!isolationRequested()) {
    throw new WorkerRuntimeError(
      `${opts.worker}: MOMENTRA_WORKER_ISOLATION=1 is required; refusing silent production defaults`
    );
  }
  const databaseUrl = resolveWorkerDatabaseUrl();
  const db = parseDatabaseUrlIdentity(databaseUrl);

  let redisHost: string | null = null;
  let redisPort: number | null = null;
  if (opts.requireRedis) {
    const redisUrl = process.env.REDIS_URL?.trim();
    if (!redisUrl) {
      throw new WorkerRuntimeError(`${opts.worker}: REDIS_URL is required`);
    }
    const redis = assertIsolatedRedisUrl(redisUrl);
    redisHost = redis.host;
    redisPort = redis.port;
  }

  return {
    worker: opts.worker,
    isolation: true,
    testDatabaseMode: true,
    databaseHost: db.host,
    databasePort: db.port,
    databaseName: db.database,
    databaseUser: db.user,
    redisHost,
    redisPort,
  };
}

export function logWorkerHealth(identity: WorkerRuntimeIdentity, extra?: Record<string, unknown>): void {
  console.log(
    JSON.stringify({
      level: 'info',
      worker: identity.worker,
      msg: 'worker_health',
      isolation: identity.isolation,
      testDatabaseMode: identity.testDatabaseMode,
      databaseHost: identity.databaseHost,
      databasePort: identity.databasePort,
      databaseName: identity.databaseName,
      databaseUser: identity.databaseUser,
      redisHost: identity.redisHost,
      redisPort: identity.redisPort,
      ...extra,
    })
  );
}

export async function assertWorkerDatabaseIdentity(
  query: {
    query: (sql: string, params?: unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>;
  }
): Promise<void> {
  await assertConnectedTestDatabaseIdentity(query);
}
