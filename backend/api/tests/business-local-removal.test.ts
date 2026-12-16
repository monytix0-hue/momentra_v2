/**
 * P0-B Business isolation guards: Business writes fail closed; Personal/Group intact.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AppError, ErrorCode } from '../src/platform/errors/errors';
import {
  createMomentSchema,
  duplicateBusinessMoment,
  linkBusinessMomentCompany,
  updateBusinessSetupDraft,
} from '../src/modules/moment/service';
import { validateAndMergeBusinessPreferences } from '../src/modules/moment/setup-preferences';
import { resolveStoryFamilyProfile } from '../src/modules/story/profiles';
import { buildMomentStorySnapshot } from '../src/modules/story/snapshot';
import { BUSINESS_UNAVAILABLE_MESSAGE } from '../src/platform/business-isolation/unavailable';

function assertBusinessUnavailable(err: unknown): boolean {
  assert.ok(err instanceof AppError);
  assert.equal(err.code, ErrorCode.GOVERNANCE_DENIED);
  assert.equal(err.httpStatus, 501);
  assert.match(err.message, /unavailable pending rebuild/i);
  return true;
}

describe('local Business removal', () => {
  it('rejects BUSINESS on the create schema before persistence', () => {
    const parsed = createMomentSchema.safeParse({
      domainCode: 'BUSINESS',
      momentTypeCode: 'BUSINESS_OPERATIONS',
      title: 'Shop',
      businessSetup: {
        familyCode: 'RETAIL_CONSUMER',
        preferences: { subtype: 'RETAIL_STORE' },
      },
    });
    assert.equal(parsed.success, false);
    if (parsed.success) return;
    const messages = parsed.error.issues.map((issue) => issue.message).join(' ');
    assert.match(messages, /unavailable pending rebuild/i);
  });

  it('still accepts PERSONAL and GROUP create payloads', () => {
    const personal = createMomentSchema.safeParse({
      domainCode: 'PERSONAL',
      momentTypeCode: 'LIFE_OPERATIONS',
      title: 'Life',
    });
    assert.equal(personal.success, true);

    const group = createMomentSchema.safeParse({
      domainCode: 'GROUP',
      momentTypeCode: 'TRIP',
      title: 'Trip',
      groupSetup: {
        budgets: [{ currencyCode: 'INR', amount: '1000', isPrimary: true }],
      },
    });
    assert.equal(group.success, true);
  });

  it('fails closed on business preference merge without echoing input', () => {
    assert.throws(
      () =>
        validateAndMergeBusinessPreferences('RETAIL_CONSUMER', {
          subtype: 'RETAIL_STORE',
          identityName: 'Shop',
        }),
      assertBusinessUnavailable
    );
  });

  it('refuses business link, duplicate, and setup update before any query', async () => {
    const client = {
      query() {
        throw new Error('business SQL must not run');
      },
    };
    await assert.rejects(
      () => linkBusinessMomentCompany(client as never, {} as never, 'moment', 'company'),
      assertBusinessUnavailable
    );
    await assert.rejects(
      () => duplicateBusinessMoment(client as never, {} as never, 'moment'),
      assertBusinessUnavailable
    );
    await assert.rejects(
      () =>
        updateBusinessSetupDraft(client as never, {} as never, 'moment', {
          preferences: { subtype: 'RETAIL_STORE' },
        }),
      assertBusinessUnavailable
    );
  });

  it('rejects BUSINESS story snapshots before querying business tables', async () => {
    const calls: string[] = [];
    const client = {
      async query(sql: string) {
        calls.push(sql);
        if (/FROM core\.moment\b/.test(sql) && /domain_code/.test(sql)) {
          return {
            rows: [
              {
                title: 'Shop',
                status: 'ACTIVE',
                domain_code: 'BUSINESS',
                start_at: null,
                end_at: null,
                completed_at: null,
                moment_type_code: 'RETAIL_STORE',
                group_family: null,
              },
            ],
          };
        }
        throw new Error(`unexpected SQL: ${sql}`);
      },
    };
    await assert.rejects(
      () => buildMomentStorySnapshot(client as never, 'moment-1'),
      assertBusinessUnavailable
    );
    assert.equal(calls.length, 1);
    assert.doesNotMatch(calls[0]!, /business\./);
    assert.equal(BUSINESS_UNAVAILABLE_MESSAGE.includes('rebuild'), true);
  });

  it('does not map a business family onto a personal or group story profile', () => {
    assert.equal(
      resolveStoryFamilyProfile({
        businessFamily: 'MARKETING_CAMPAIGNS',
        momentTypeCode: 'TRIP',
        groupFamily: 'SHARED_EXPERIENCE',
      }),
      'TRIP'
    );
    assert.equal(
      resolveStoryFamilyProfile({ momentTypeCode: 'HOUSE_PARTY', groupFamily: 'SHARED_EXPERIENCE' }),
      'HOUSE_PARTY'
    );
  });
});
