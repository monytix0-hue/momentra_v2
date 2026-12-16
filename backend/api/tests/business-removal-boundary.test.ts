import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const routerPath = new URL('../src/api/v1/router.ts', import.meta.url);

function routes() {
  const source = readFileSync(routerPath, 'utf8');
  return [...source.matchAll(/v1Router\.(?:get|post|patch|delete|put|use)\(\s*'([^']+)'/g)].map((match) => match[1]);
}

test('Business and company mounts are retired fail-closed; Personal and Group remain', () => {
  const source = readFileSync(routerPath, 'utf8');
  const paths = routes();
  // P0-C: retired mounts remain for 501 compatibility; no operational Business handlers.
  assert.ok(paths.includes('/business'));
  assert.ok(paths.includes('/companies'));
  assert.ok(paths.includes('/company/invites'));
  assert.match(source, /businessRetiredHttp/);
  assert.ok(!source.includes("modules/business/"));
  assert.ok(!paths.includes('/moments/:momentId/business-setup'));
  for (const path of ['/personal/moments', '/group/moments', '/moments', '/group/invites', '/personal/life']) {
    assert.ok(paths.includes(path), `Shared route must survive: ${path}`);
  }
});

test('Bootstrap has no Business database or projection calls', () => {
  const source = readFileSync(new URL('../src/modules/device/bootstrap.ts', import.meta.url), 'utf8');
  assert.ok(!source.includes('listBusinessMoments'));
  assert.ok(!source.includes('businessService'));
  assert.match(source, /business:\s*\[\]/);
  assert.match(source, /companies:\s*\[\]/);
});
