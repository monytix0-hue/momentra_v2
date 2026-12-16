/**
 * P0-B: Ledger backfill CLI retired with Business module isolation.
 * Legacy implementation lived in modules/business/ledger-backfill (removed).
 * Never runs V103. Does not fabricate ledger results.
 *
 *   npx tsx scripts/business-v104-backfill.ts
 */
console.error(
  JSON.stringify({
    code: 'BUSINESS_UNAVAILABLE',
    message:
      'Business ledger backfill is unavailable pending rebuild. modules/business was isolated in P0-B.',
  })
);
process.exit(1);
