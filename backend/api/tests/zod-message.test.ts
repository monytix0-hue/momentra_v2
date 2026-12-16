import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { formatZodError, unrecognizedKeysFromZodMessage } from '../src/platform/errors/zod-message';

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

});
