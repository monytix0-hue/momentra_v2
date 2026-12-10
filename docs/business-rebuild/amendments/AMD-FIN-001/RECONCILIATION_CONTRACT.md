# Reconciliation Contract

Authorized path for incomplete obligations: re-issue is **not** automatic. No approved separate ReconcileOpeningObligation command in freeze.
New openings use atomic RecordOpening* with journals.
Existing incomplete rows: remain incomplete until an authorized future reconciliation command (if approved) succeeds.
Properties when reconciling (future): source-linked, idempotent, cutover evidence, no delete/recreate.
