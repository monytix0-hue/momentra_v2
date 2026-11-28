/**
 * CM-18 — Client Campaign setup (Figma 5:33148) persists Payment terms + Tax
 * through the existing JSONB setup preferences (no migration).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CLIENT_PAYMENT_TERMS,
  CLIENT_TAX_RATES,
  expandOperatingPreferencesForUi,
  normalizeOperatingPreferences,
} from '../src/modules/business/operating-catalog';
// Load order matters: service before setup-preferences (same as business-setup-draft.test.ts).
import '../src/modules/moment/service';
import { validateAndMergeBusinessPreferences } from '../src/modules/moment/setup-preferences';

const creator = { userId: '11111111-1111-1111-1111-111111111111', displayName: 'Owner' };

const clientBase = {
  subtype: 'CLIENT_CAMPAIGN',
  campaignName: 'Skyline Phase II',
  clientName: 'Northstar Residences',
  monthlyBudget: '550000',
  monthlyTarget: '300',
  startDate: '2026-11-01',
};

describe('client campaign payment terms + tax (setup prefs)', () => {
  it('stores canonical payment terms and tax for CLIENT_CAMPAIGN', () => {
    const closed = normalizeOperatingPreferences(
      'MARKETING_CAMPAIGNS',
      { ...clientBase, paymentTerms: 'net   15', taxRate: 'gst 18%' },
      creator,
      { draft: true }
    );
    assert.equal(closed.paymentTerms, 'Net 15');
    assert.equal(closed.taxRate, 'GST 18%');
  });

  it('drops unknown values instead of storing free text', () => {
    const closed = normalizeOperatingPreferences(
      'MARKETING_CAMPAIGNS',
      { ...clientBase, paymentTerms: 'Net 90', taxRate: '19%' },
      creator,
      { draft: true }
    );
    assert.equal(closed.paymentTerms, '');
    assert.equal(closed.taxRate, '');
  });

  it('accepts every option the apps offer', () => {
    for (const option of CLIENT_PAYMENT_TERMS) {
      const closed = normalizeOperatingPreferences('MARKETING_CAMPAIGNS', { ...clientBase, paymentTerms: option }, creator, { draft: true });
      assert.equal(closed.paymentTerms, option);
    }
    for (const option of CLIENT_TAX_RATES) {
      const closed = normalizeOperatingPreferences('MARKETING_CAMPAIGNS', { ...clientBase, taxRate: option }, creator, { draft: true });
      assert.equal(closed.taxRate, option);
    }
  });

  it('is Client-only: Own campaigns and other families keep them empty', () => {
    const own = normalizeOperatingPreferences(
      'MARKETING_CAMPAIGNS',
      {
        subtype: 'OWN_BUSINESS_CAMPAIGN',
        campaignName: 'Harbor launch',
        brandName: 'Harbor & Loom',
        monthlyBudget: '50000',
        startDate: '2026-11-01',
        paymentTerms: 'Net 15',
        taxRate: 'GST 18%',
      },
      creator,
      { draft: true }
    );
    assert.equal(own.paymentTerms, '');
    assert.equal(own.taxRate, '');
    const trading = normalizeOperatingPreferences(
      'TRADING_DISTRIBUTION',
      { subtype: 'TRADING_WHOLESALE', businessName: 'N', companyName: 'N Co', paymentTerms: 'Net 15', taxRate: 'GST 18%' },
      creator,
      { draft: true }
    );
    assert.equal(trading.paymentTerms, '');
    assert.equal(trading.taxRate, '');
  });

  it('round-trips through the draft merge and UI expansion (setup reopen)', () => {
    const merged = validateAndMergeBusinessPreferences(
      'MARKETING_CAMPAIGNS',
      { ...clientBase, paymentTerms: 'Net 30', taxRate: 'GST 12%' },
      creator,
      { draft: true }
    );
    assert.equal(merged.paymentTerms, 'Net 30');
    assert.equal(merged.taxRate, 'GST 12%');
    const ui = expandOperatingPreferencesForUi(merged, { forUi: true });
    assert.equal(ui.paymentTerms, 'Net 30');
    assert.equal(ui.taxRate, 'GST 12%');
  });

  it('activation (non-draft) keeps them too', () => {
    const active = normalizeOperatingPreferences(
      'MARKETING_CAMPAIGNS',
      { ...clientBase, paymentTerms: 'Due on receipt', taxRate: 'Exempt' },
      creator
    );
    assert.equal(active.paymentTerms, 'Due on receipt');
    assert.equal(active.taxRate, 'Exempt');
  });
});
