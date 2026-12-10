# Acceptance Registry Delta — AMD-INT-001

## Corpus (do not overwrite freeze)

| Layer | Count (freeze) | Note |
|-------|---------------:|------|
| Historical canonical ATCs | 648 | Remain in frozen sources as design NOT_EXECUTED |
| Expanded unique | 708 | Offline/authz expansions preserved |
| Prior AMD supplements | D12/FIN-001/FIN-002/INV-001 | Additive ACC-* IDs |

## Runtime ledger

Maintain **separate** runtime acceptance ledger under `docs/business-rebuild/evidence/AMD-INT-001/` — do not mutate frozen NOT_EXECUTED rows.

## New supplemental IDs (prefix)

`ACC-INT-001-*` covering C1–C8 mandatory scenarios listed in the master contract (acquisition, adjustment, clearing, correction, combined settlement, statutory isolation, integrity journeys A–G).

## Mapping requirement

Every requirement → WP · source · command/query · entity · journal · security · risk · approval · event · acceptance ID · test · assertion · activation status.

## PASS standard

PostgreSQL domain fixtures only. Docs/static/mocks/test counts ≠ PASS.
