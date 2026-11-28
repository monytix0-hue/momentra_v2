import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { formatZodError, unrecognizedKeysFromZodMessage } from '../src/platform/errors/zod-message';
import { createOperatingMasterSchema } from '../src/modules/business/operating-masters';

describe('formatZodError', () => {
  it('turns unrecognized_keys into a short sentence instead of raw JSON', () => {
    const schema = z.object({ name: z.string() }).strict();
    const parsed = schema.safeParse({ name: 'Rice 25kg', status: 'ACTIVE' });
    assert.equal(parsed.success, false);
    if (parsed.success) return;
    const message = formatZodError(parsed.error);
    assert.equal(message, "This form sent a field the server doesn't accept: status.");
    assert.equal(message.includes('['), false);
    assert.deepEqual(unrecognizedKeysFromZodMessage(parsed.error.message), ['status']);
  });

  it('SKU create schema (Trading / Distribution) accepts status so this error does not fire', () => {
    const parsed = createOperatingMasterSchema.parse({
      kind: 'SKU',
      name: 'Rice 25kg',
      unit: 'bag',
      sellPrice: '1800',
      status: 'ACTIVE',
      payload: { category: 'Staples', pack: '25kg', trackBatch: true },
    });
    assert.equal(parsed.status, 'ACTIVE');
  });
});
