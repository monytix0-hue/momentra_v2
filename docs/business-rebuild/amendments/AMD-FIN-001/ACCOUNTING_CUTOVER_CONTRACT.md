# Accounting Cutover Contract

- Field: `biz.company.accounting_cutover_on` (DATE, nullable)
- Authority: UpdateCompanySettings (`accountingCutoverOn`)
- Required before opening journal posting (fail-closed ACCOUNTING_CUTOVER_REQUIRED)
- Locked after any OPENING_RECEIVABLE/PAYABLE journal exists (ACCOUNTING_CUTOVER_LOCKED)
- Not inferred from created_at / now / first command
- Journal business_effective_on = cutover date
- original_obligation_on and due_on remain distinct on obligation
