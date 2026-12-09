/**
 * WP-P2.1 — /v1/biz HTTP surface.
 *
 * Authorized here:
 * - GET /foundation — honest isolation/status metadata (no financial data).
 * - Catch-all fail-closed for every other method/path (no placeholder ops).
 *
 * Not authorized: 64 proposed Business API operations, finance, inventory, workers.
 */
import { Router } from 'express';
import {
  BIZ_CANONICAL_MOMENT_TYPES,
  BIZ_EVENT_NAMESPACE,
  BIZ_HTTP_NAMESPACE,
  BIZ_MODULE_ID,
  BIZ_SCHEMA_NAMESPACE,
  BIZ_WORK_PACKAGE,
} from './module';
import { bizFeatureGateSnapshot } from './feature-gate';
import { bizUnimplementedHttp } from './fail-closed';

export const bizRouter = Router();

bizRouter.get('/foundation', (req, res) => {
  const gate = bizFeatureGateSnapshot();
  res.status(200).json({
    moduleId: BIZ_MODULE_ID,
    workPackage: BIZ_WORK_PACKAGE,
    httpNamespace: BIZ_HTTP_NAMESPACE,
    eventNamespace: BIZ_EVENT_NAMESPACE,
    schemaNamespace: BIZ_SCHEMA_NAMESPACE,
    runtimeEnabled: gate.runtimeEnabled,
    featureFlagIsAuthorization: gate.isAuthorization,
    emergencyAccessEnabled: gate.emergencyAccessEnabled,
    emergencyExportDatasets: gate.emergencyExportDatasets,
    operationalCommandsRegistered: 0,
    financialEndpointsRegistered: 0,
    inventoryEndpointsRegistered: 0,
    workersRegistered: 0,
    schedulersRegistered: 0,
    migrationsExecuted: 0,
    canonicalMomentTypes: [...BIZ_CANONICAL_MOMENT_TYPES],
    legacyBusinessQuarantine: '/v1/business/*',
    status: gate.runtimeEnabled
      ? 'FOUNDATION_ONLY_NO_OPERATIONS'
      : 'INACTIVE_FAIL_CLOSED',
    correlationId: req.headers['x-correlation-id'] ?? null,
  });
});

// Fail closed for every other /v1/biz path — no fake financial/inventory success.
bizRouter.use(bizUnimplementedHttp);
