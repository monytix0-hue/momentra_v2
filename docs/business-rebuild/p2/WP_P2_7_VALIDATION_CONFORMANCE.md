# WP-P2.7 Validation Conformance

- Envelope + typed payload via Zod strict schemas
- Decimal-safe money/quantity (`decimal.ts`); float money rejected
- Currency minor-unit precision (INR=2)
- Acknowledgement integrity override forbidden
- `ACKNOWLEDGEMENT_REQUIRED` reasonCode mapped onto `VALIDATION_FAILED` when needed
- Resource expectedVersion → `VERSION_CONFLICT` / `SOURCE_VERSION_CONFLICT`
