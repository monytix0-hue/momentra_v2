/**
 * WP-P2.1 acceptance — Business module isolation & runtime foundation.
 * Static + unit; no production DB / Redis / queue connections.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import {
  BIZ_CANONICAL_MOMENT_TYPES,
  BIZ_EVENT_NAMESPACE,
  BIZ_HTTP_NAMESPACE,
  BIZ_MODULE_ID,
  BIZ_SCHEMA_NAMESPACE,
  BIZ_WORK_PACKAGE,
  assertBizV1RuntimeActive,
  bizFeatureGateSnapshot,
  isBizV1RuntimeEnabled,
  throwBizOperationUnavailable,
  throwBizRuntimeInactive,
} from '../src/modules/biz';
import { AppError, ErrorCode } from '../src/platform/errors/errors';

const bizRootDir = fileURLToPath(new URL('../src/modules/biz', import.meta.url));
const routerFile = fileURLToPath(new URL('../src/api/v1/router.ts', import.meta.url));
const workersRootDir = fileURLToPath(new URL('../../workers', import.meta.url));
const frdsBusinessDir = fileURLToPath(new URL('../../../frds/migrations/business', import.meta.url));
const bizRouterFile = fileURLToPath(new URL('../src/modules/biz/router.ts', import.meta.url));

function read(path: string): string {
  return readFileSync(path, 'utf8');
}

function listTsFiles(dir: string, acc: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (name === 'node_modules' || name === 'dist') continue;
      listTsFiles(full, acc);
    } else if (name.endsWith('.ts')) {
      acc.push(full);
    }
  }
  return acc;
}

describe('WP-P2.1 Business module isolation', () => {
  it('exposes canonical module metadata without retired Business types', () => {
    assert.equal(BIZ_MODULE_ID, 'biz');
    assert.equal(BIZ_WORK_PACKAGE, 'AMD-D12-001');
    assert.equal(BIZ_HTTP_NAMESPACE, '/v1/biz');
    assert.equal(BIZ_EVENT_NAMESPACE, 'biz.v1');
    assert.equal(BIZ_SCHEMA_NAMESPACE, 'biz');
    assert.deepEqual([...BIZ_CANONICAL_MOMENT_TYPES], [
      'TRADING_DISTRIBUTION',
      'MANUFACTURING',
      'RETAIL_STORE',
      'CLIENT_CAMPAIGN',
      'OWN_BUSINESS_CAMPAIGN',
    ]);
    assert.ok(!BIZ_CANONICAL_MOMENT_TYPES.includes('RESTAURANT' as never));
    assert.ok(!BIZ_CANONICAL_MOMENT_TYPES.includes('CONSUMER_SERVICE' as never));
  });

  it('defaults the feature gate to fail-closed and never treats flags as authorization', () => {
    delete process.env.BIZ_V1_RUNTIME_ENABLED;
    const prev = process.env.FEATURE_FLAGS;
    delete process.env.FEATURE_FLAGS;
    try {
      assert.equal(isBizV1RuntimeEnabled(), false);
      const snap = bizFeatureGateSnapshot();
      assert.equal(snap.runtimeEnabled, false);
      assert.equal(snap.isAuthorization, false);
      assert.equal(snap.emergencyAccessEnabled, false);
      assert.equal(snap.emergencyExportDatasets, 0);
      assert.throws(() => assertBizV1RuntimeActive(), (err: unknown) => {
        assert.ok(err instanceof AppError);
        assert.equal(err.httpStatus, 501);
        assert.equal(err.code, ErrorCode.GOVERNANCE_DENIED);
        return true;
      });
    } finally {
      if (prev === undefined) delete process.env.FEATURE_FLAGS;
      else process.env.FEATURE_FLAGS = prev;
    }
  });

  it('enables runtime only via explicit opt-in flag (still not authorization)', () => {
    const prevFlag = process.env.BIZ_V1_RUNTIME_ENABLED;
    const prevFeatures = process.env.FEATURE_FLAGS;
    try {
      process.env.BIZ_V1_RUNTIME_ENABLED = 'true';
      delete process.env.FEATURE_FLAGS;
      assert.equal(isBizV1RuntimeEnabled(), true);
      assert.equal(bizFeatureGateSnapshot().isAuthorization, false);

      delete process.env.BIZ_V1_RUNTIME_ENABLED;
      process.env.FEATURE_FLAGS = JSON.stringify({ biz_v1_runtime: true });
      assert.equal(isBizV1RuntimeEnabled(), true);

      process.env.FEATURE_FLAGS = JSON.stringify({ biz_v1_runtime: 'true' });
      assert.equal(isBizV1RuntimeEnabled(), false);
    } finally {
      if (prevFlag === undefined) delete process.env.BIZ_V1_RUNTIME_ENABLED;
      else process.env.BIZ_V1_RUNTIME_ENABLED = prevFlag;
      if (prevFeatures === undefined) delete process.env.FEATURE_FLAGS;
      else process.env.FEATURE_FLAGS = prevFeatures;
    }
  });

  it('throws fail-closed AppErrors for inactive and unimplemented operations', () => {
    assert.throws(() => throwBizRuntimeInactive(), (err: unknown) => {
      assert.ok(err instanceof AppError);
      assert.equal(err.httpStatus, 501);
      return true;
    });
    assert.throws(() => throwBizOperationUnavailable(), (err: unknown) => {
      assert.ok(err instanceof AppError);
      assert.equal(err.httpStatus, 501);
      return true;
    });
  });

  it('registers /biz after legacy /business quarantine and does not restore modules/business', () => {
    const source = read(routerFile);
    assert.match(source, /businessRetiredHttp/);
    assert.match(source, /v1Router\.use\('\/business',\s*businessRetiredHttp\)/);
    assert.match(source, /v1Router\.use\('\/biz',\s*bizRouter\)/);
    assert.match(source, /from '\.\.\/\.\.\/modules\/biz\/router'/);
    assert.ok(!source.includes("modules/business/"));
    assert.ok(!source.includes("modules/business'"));
  });

  it('biz module sources never import retired Business implementations', () => {
    const files = listTsFiles(bizRootDir);
    assert.ok(files.length >= 4);
    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      assert.ok(!source.includes("modules/business/"), file);
      assert.ok(!source.includes("from '../business"), file);
      assert.ok(!source.includes("from '../../business"), file);
    }
  });

  it('does not register biz workers or schedulers in worker packages', () => {
    const workerFiles = listTsFiles(workersRootDir);
    for (const file of workerFiles) {
      const source = readFileSync(file, 'utf8');
      assert.ok(!source.includes('modules/biz'), file);
      assert.ok(!source.includes("modules/business/"), file);
    }
  });

  it('only allows authorized additive biz migrations under frds discovery (V106–V128)', () => {
    let names: string[] = [];
    try {
      names = readdirSync(frdsBusinessDir);
    } catch {
      names = [];
    }
    const authorizedBiz = new Set([
      'V106__biz_schema_foundation.sql',
      'V107__biz_tenant_foundation_tables.sql',
      'V108__biz_moment_lifecycle_setup.sql',
      'V109__biz_master_data_foundation.sql',
      'V110__biz_command_idempotency_extension.sql',
      'V111__biz_approval_foundation.sql',
      'V112__biz_approval_d12_policy_dimensions.sql',
      'V113__biz_journal_foundation.sql',
      'V114__biz_financial_accounts_foundation.sql',
      'V115__biz_obligation_foundation.sql',
      'V116__biz_opening_accounting_amd_fin_001.sql',
      'V117__biz_settlement_foundation.sql',
      'V118__biz_amd_fin_002_accounts_opening_cash_bank.sql',
      'V119__biz_advance_foundation.sql',
      'V120__biz_tax_infrastructure.sql',
      'V121__biz_fx_snapshot.sql',
      'V122__biz_correction_foundation.sql',
      'V123__biz_inventory_movement_ledger.sql',
      'V124__biz_cost_layer_and_inventory_accounts.sql',
      'V125__biz_stock_reservation.sql',
      'V126__biz_order_quotation_commitments.sql',
      'V127__biz_stock_transfer.sql',
      'V128__biz_amd_int_001_shared_engine_accounts.sql',
    ]);
    const bizNamed = names.filter((n) => n.toLowerCase().includes('biz') && n.endsWith('.sql'));
    for (const name of bizNamed) {
      assert.ok(authorizedBiz.has(name), `unexpected biz migration: ${name}`);
    }
    assert.ok(!names.some((n) => n.startsWith('V103') && !n.includes('drop_business')));
  });

  it('company workspace + AssignRole + Moment lifecycle + master data + approval routes are registered; finance/inventory remain fail-closed', () => {
    const source = read(bizRouterFile);
    assert.match(source, /bizRouter\.get\('\/foundation'/);
    assert.match(source, /bizRouter\.get\('\/companies'/);
    assert.match(source, /bizRouter\.post\('\/companies'/);
    assert.match(source, /bizRouter\.post\('\/companies\/:companyId\/roles'/);
    assert.match(source, /bizRouter\.get\('\/moment-types'/);
    assert.match(source, /bizRouter\.post\('\/companies\/:companyId\/setup-drafts'/);
    assert.match(source, /bizRouter\.post\('\/moments\/:momentId\/activate'/);
    assert.match(source, /bizRouter\.post\('\/commands'/);
    assert.match(source, /bizRouter\.get\('\/moments\/:momentId\/products'/);
    assert.match(source, /bizRouter\.get\('\/companies\/:companyId\/uoms'/);
    assert.match(source, /bizRouter\.get\('\/companies\/:companyId\/approval-policies'/);
    assert.match(source, /bizRouter\.get\('\/companies\/:companyId\/approval-queue'/);
    assert.match(source, /bizUnimplementedHttp/);
    assert.ok(!/bizRouter\.(get|post|patch|put|delete)\('\/(finance|inventory|orders)/.test(source));
  });

  it('Personal and Group router mounts remain present', () => {
    const source = read(routerFile);
    const paths = [...source.matchAll(/v1Router\.(?:get|post|patch|delete|put|use)\(\s*'([^']+)'/g)].map(
      (m) => m[1]
    );
    for (const path of ['/personal/moments', '/group/moments', '/moments', '/group/invites', '/personal/life']) {
      assert.ok(paths.includes(path), path);
    }
    assert.ok(paths.includes('/business'));
    assert.ok(paths.includes('/biz'));
  });
});

describe('WP-P2.1 /v1/biz HTTP surface (isolated router)', () => {
  it('returns foundation metadata and fail-closes unknown operations without DB', async () => {
    process.env.ALLOW_DEV_AUTH = '1';
    const express = (await import('express')).default;
    const request = (await import('supertest')).default;
    const { bizRouter } = await import('../src/modules/biz/router');
    const app = express();
    app.use('/v1/biz', bizRouter);

    const foundation = await request(app).get('/v1/biz/foundation');
    assert.equal(foundation.status, 200);
    assert.equal(foundation.body.workPackage, 'AMD-D12-001');
    assert.equal(foundation.body.runtimeEnabled, false);
    assert.equal(foundation.body.operationalCommandsRegistered, 63);
    assert.equal(foundation.body.status, 'INACTIVE_FAIL_CLOSED');
    assert.equal(foundation.body.financialEndpointsRegistered, 0);
    assert.equal(foundation.body.emergencyAccessEnabled, false);

    const unknown = await request(app).post('/v1/biz/commands/record-sale');
    assert.equal(unknown.status, 501);
    assert.equal(unknown.body.code, 'BIZ_RUNTIME_INACTIVE');

    const legacyShape = await request(app).get('/v1/biz/finance/profit');
    assert.equal(legacyShape.status, 501);
  });
});
