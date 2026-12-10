# Opening Journal Templates

## JT_OPENING_AR
- Command: RecordOpeningReceivable
- Dr AR / Cr EQUITY (OPENING_BALANCE)
- Effective date: company.accounting_cutover_on
- source_document_type: OPENING_RECEIVABLE
- source_document_id: obligation_id
- No SALES / CASH / BANK / SUSPENSE / tax / inventory

## JT_OPENING_AP
- Command: RecordOpeningPayable
- Dr EQUITY / Cr AP (OPENING_BALANCE)
- Effective date: company.accounting_cutover_on
- source_document_type: OPENING_PAYABLE
- Same prohibitions as AR
