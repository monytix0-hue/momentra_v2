/**
 * Apply schema migrations from frds/migrations (V001–V029 + V031+).
 *
 * Layout (product buckets for browsing; apply order is still global):
 *   frds/migrations/{personal,group,business,shared}/V###__*.sql
 * Flat files under frds/migrations/ are still resolved as a fallback.
 *
 * Ledger keys on basename only so path moves do not re-run applied migrations.
 *
 * V030 is the final production-readiness validation gate and must NEVER execute
 * as part of normal feature development — even if listed in MIGRATION_ORDER.txt.
 * Use an explicit future ops path for V030 only when intentionally validating production.
 */
import fs from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import { Pool, PoolClient } from 'pg';
import dotenv from 'dotenv';
import {
  assertConnectedTestDatabaseIdentity,
  isExplicitTestTargetMode,
  resolveMigratorTarget,
} from '../src/platform/database/test-database-safety';

// Never load backend/.env when targeting a disposable test DB so production env files
// cannot inject or override test credentials/URLs.
if (!isExplicitTestTargetMode(process.env, process.argv)) {
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });
}

const FRDS = path.resolve(__dirname, '../../../frds');
const MIGRATIONS = path.join(FRDS, 'migrations');
const DEFAULT_MANIFEST = path.join(FRDS, 'manifest', 'MIGRATION_ORDER.txt');
const PRODUCT_BUCKETS = ['personal', 'group', 'business', 'shared'] as const;

/**
 * Disposable verification may point at a committed approved order without rewriting
 * the working-tree MIGRATION_ORDER.txt or deleting dirty on-disk V133/V134 files.
 */
function resolveManifestPath(): { manifest: string; approvedOnly: boolean } {
  const override = process.env.MOMENTRA_APPROVED_MIGRATION_ORDER?.trim();
  if (!override) return { manifest: DEFAULT_MANIFEST, approvedOnly: false };
  if (!isExplicitTestTargetMode(process.env, process.argv)) {
    throw new Error('MOMENTRA_APPROVED_MIGRATION_ORDER is allowed only in explicit disposable test-db mode');
  }
  const resolved = path.resolve(override);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Approved migration order file not found: ${resolved}`);
  }
  return { manifest: resolved, approvedOnly: true };
}

function isUnauthorizedPlanningMigration(file: string): boolean {
  const name = path.basename(file);
  return name.startsWith('V131') || name.startsWith('V132') || name.startsWith('V133') || name.startsWith('V134');
}

/** V030 production validation gate — blocked from all migrate runner paths. */
function isV030Blocked(file: string): boolean {
  return path.basename(file).startsWith('V030');
}

/**
 * V103 drops the entire business schema. Never apply via the normal migrator.
 * Opt-in only with ALLOW_DESTRUCTIVE_V103=1 on a confirmed throwaway V4/dev DB.
 * Callers: runMigrationFile / main install filter in this file.
 * User: "Do not execute the destructive V103 teardown."
 */
function isV103TeardownBlocked(file: string): boolean {
  const name = path.basename(file);
  if (!name.startsWith('V103__drop_business_v4_teardown')) return false;
  return process.env.ALLOW_DESTRUCTIVE_V103 !== '1';
}

function isMigrationBlocked(file: string): boolean {
  return isV030Blocked(file) || isV103TeardownBlocked(file);
}

/** Resolve migration basename to an absolute path under product buckets or flat root. */
function resolveMigrationPath(basename: string): string {
  const name = path.basename(basename);
  for (const bucket of PRODUCT_BUCKETS) {
    const candidate = path.join(MIGRATIONS, bucket, name);
    if (fs.existsSync(candidate)) return candidate;
  }
  const flat = path.join(MIGRATIONS, name);
  if (fs.existsSync(flat)) return flat;
  throw new Error(`Migration file not found under ${MIGRATIONS}: ${name}`);
}

/** All V*.sql files on disk (buckets + flat). */
function listMigrationFilesOnDisk(): string[] {
  const found = new Set<string>();
  if (!fs.existsSync(MIGRATIONS)) return [];
  for (const bucket of PRODUCT_BUCKETS) {
    const dir = path.join(MIGRATIONS, bucket);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      if (/^V\d{3}__.+\.sql$/i.test(f)) found.add(f);
    }
  }
  for (const f of fs.readdirSync(MIGRATIONS)) {
    if (/^V\d{3}__.+\.sql$/i.test(f)) found.add(f);
  }
  return [...found].sort();
}

/** Fail if any on-disk migration is missing from MIGRATION_ORDER.txt. */
function assertOrderCoversDisk(order: string[], approvedOnly: boolean): void {
  const orderSet = new Set(order.map((f) => path.basename(f)));
  const onDisk = listMigrationFilesOnDisk();
  const missing = onDisk.filter((f) => {
    if (orderSet.has(f)) return false;
    // Approved-chain verification ignores unauthorized dirty files that remain on disk.
    return !(approvedOnly && isUnauthorizedPlanningMigration(f));
  });
  if (missing.length > 0) {
    throw new Error(
      `MIGRATION_ORDER.txt missing ${missing.length} on-disk file(s):\n` +
        missing.map((f) => `  - ${f}`).join('\n')
    );
  }
  if (approvedOnly) {
    const blocked = order.filter((f) => isUnauthorizedPlanningMigration(f));
    if (blocked.length > 0) {
      throw new Error(
        `Approved migration order must not include unauthorized files:\n` +
          blocked.map((f) => `  - ${f}`).join('\n')
      );
    }
  }
}

/** Forward pack: any V### with number >= 31 (except blocked V030 handled elsewhere). */
function isForwardPackFile(file: string): boolean {
  const m = path.basename(file).match(/^V(\d{3})__/);
  if (!m) return false;
  const n = parseInt(m[1]!, 10);
  return n >= 31;
}

async function ensureLedger(client: PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS public.momentra_migration_ledger (
      migration_file TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      checksum TEXT
    );
  `);
}

async function isApplied(client: PoolClient, file: string): Promise<boolean> {
  const r = await client.query<{ n: string }>(
    `SELECT COUNT(*)::text AS n FROM public.momentra_migration_ledger WHERE migration_file = $1`,
    [file]
  );
  return parseInt(r.rows[0]?.n ?? '0', 10) > 0;
}

async function markApplied(client: PoolClient, file: string): Promise<void> {
  const sql = fs.readFileSync(resolveMigrationPath(file), 'utf8');
  const checksum = createHash('sha256').update(sql).digest('hex');
  await client.query(
    `INSERT INTO public.momentra_migration_ledger (migration_file, checksum)
     VALUES ($1, $2)
     ON CONFLICT (migration_file) DO UPDATE SET checksum = EXCLUDED.checksum, applied_at = now()`,
    [file, checksum]
  );
}

async function verifyMigrationApplied(client: PoolClient, file: string): Promise<boolean> {
  const checks: Record<string, string> = {
    'V012__audit_platform.sql': `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='audit' AND table_name='audit_record') AS ok`,
    'V013__ai.sql': `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='ai' AND table_name='action_proposal') AS ok`,
    'V014__projection.sql': `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='projection' AND table_name='personal_pulse') AS ok`,
  };
  const sql = checks[file];
  if (!sql) return true;
  const r = await client.query<{ ok: boolean }>(sql);
  return r.rows[0]?.ok === true;
}

async function repairLegacySchemas(client: PoolClient): Promise<void> {
  console.warn('Repair: dropping legacy personal/business schemas (pre-FRDS tables)...');
  await client.query('DROP SCHEMA IF EXISTS personal CASCADE');
  await client.query('DROP SCHEMA IF EXISTS business CASCADE');
  await client.query(
    `DELETE FROM public.momentra_migration_ledger WHERE migration_file IN ('V003__personal.sql', 'V005__business.sql')`
  );
}

async function repairPartialPlatform(client: PoolClient): Promise<void> {
  const audit = await client.query<{ ok: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name='audit') AS ok`
  );
  if (audit.rows[0]?.ok) return;
  console.warn('Repair: platform schema exists without audit — dropping platform for V012 replay...');
  await client.query('DROP SCHEMA IF EXISTS platform CASCADE');
  await client.query(
    `DELETE FROM public.momentra_migration_ledger WHERE migration_file >= 'V012__audit_platform.sql'`
  );
}

async function runMigrationFile(client: PoolClient, file: string, opts?: { skipLedger?: boolean }): Promise<'ok' | 'skip'> {
  if (isV030Blocked(file)) {
    console.log('SKIP (V030 blocked — production validation gate only):', file);
    return 'skip';
  }
  if (isV103TeardownBlocked(file)) {
    console.log(
      'SKIP (V103 destructive teardown blocked — set ALLOW_DESTRUCTIVE_V103=1 only on confirmed throwaway DBs):',
      file
    );
    return 'skip';
  }

  const isValidation = file.startsWith('V034');
  if (!isValidation && (await isApplied(client, file)) && (await verifyMigrationApplied(client, file))) {
    console.log('SKIP (ledger):', file);
    return 'skip';
  }

  const abs = resolveMigrationPath(file);
  const sql = fs.readFileSync(abs, 'utf8');
  console.log('==>', file, `(${path.relative(MIGRATIONS, abs)})`);
  try {
    await client.query('BEGIN');
    await client.query(sql);
    if (!opts?.skipLedger && !isValidation) {
      await markApplied(client, file);
    }
    await client.query('COMMIT');
    console.log('OK', file);
    return 'ok';
  } catch (e) {
    await client.query('ROLLBACK');
    const msg = String(e);
    if (!isValidation && msg.includes('already exists') && (await verifyMigrationApplied(client, file))) {
      console.warn('SKIP (exists, verified):', file);
      await markApplied(client, file);
      return 'skip';
    }
    throw e;
  }
}

async function main(): Promise<void> {
  const installOnly = process.argv.includes('--install-only');
  const validationOnly = process.argv.includes('--validation-only');
  const repairLegacy = process.argv.includes('--repair-legacy') || process.env.REPAIR_LEGACY_SCHEMAS === '1';
  const checkOnly = process.argv.includes('--check-order');
  const { manifest, approvedOnly } = resolveManifestPath();
  const order = fs.readFileSync(manifest, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);
  assertOrderCoversDisk(order, approvedOnly);
  if (approvedOnly) {
    console.log(`Approved-chain install from ${manifest} (${order.length} entries). Unauthorized V131–V134 files on disk are ignored and not applied.`);
  }

  if (checkOnly) {
    console.log(`Order OK: ${order.length} entries cover all on-disk migrations.`);
    return;
  }

  // AMD-INT-001 / WP-P2.1A: explicit disposable test DB URL takes precedence;
  // production .env cannot override; missing test config fails closed; V103 forbidden.
  const { testMode, dbUrl } = resolveMigratorTarget(process.env, process.argv);

  console.log('Connecting for migrations...');

  // V030 and destructive V103 are never runnable via this tool unless explicitly opted in.
  // V034 forward validation remains optional.
  const blocked = order.filter((f) => isMigrationBlocked(f));
  for (const file of blocked) {
    if (isV030Blocked(file)) {
      console.log('SKIP (V030 blocked — production validation gate only):', file);
    } else if (isV103TeardownBlocked(file)) {
      console.log(
        'SKIP (V103 destructive teardown blocked — set ALLOW_DESTRUCTIVE_V103=1 only on confirmed throwaway DBs):',
        file
      );
    }
  }
  const validation = order.filter((f) => f.startsWith('V034'));
  const install = order.filter((f) => !isMigrationBlocked(f) && !validation.includes(f));
  const forwardOnly = process.argv.includes('--forward-only');

  const pool = new Pool({ connectionString: dbUrl });
  const client = await pool.connect();

  try {
    if (testMode) {
      await assertConnectedTestDatabaseIdentity(client);
    }
    await ensureLedger(client);

    const locked = await client.query<{ locked: boolean }>(
      `SELECT pg_try_advisory_lock(hashtext('momentra_migrations')) AS locked`
    );
    if (!locked.rows[0]?.locked) {
      throw new Error('Another migration runner holds the advisory lock');
    }

    if (repairLegacy) {
      await repairLegacySchemas(client);
    }
    await repairPartialPlatform(client);

    if (!validationOnly) {
      const installFiles = forwardOnly ? install.filter((f) => isForwardPackFile(f)) : install;
      for (const file of installFiles) {
        await runMigrationFile(client, file);
      }
      console.log(
        forwardOnly
          ? 'Forward pack complete (V031+; V030 skipped)'
          : 'Schema installation complete (V001–V029 + V031+; V030 skipped)'
      );
    }

    if (!installOnly) {
      for (const file of validation) {
        console.log('==> validation', file);
        await runMigrationFile(client, file);
        console.log('OK validation', file);
      }
    }
  } finally {
    await client.query(`SELECT pg_advisory_unlock(hashtext('momentra_migrations'))`);
    client.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
