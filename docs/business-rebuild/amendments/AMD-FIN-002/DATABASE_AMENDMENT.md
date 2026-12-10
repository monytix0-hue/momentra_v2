# Database Amendment (additive)

Next migration(s) after V117 — exact IDs chosen at runtime from catalog.

## Expected changes

1. Seed system accounts: CUSTOMER_ADVANCE, SUPPLIER_ADVANCE, TAX_PAYABLE, TAX_RECOVERABLE  
2. `company_account` multi-bank: drop single `(company_id, account_code)` uniqueness; add `account_instance_key` / `display_name`; UNIQUE `(company_id, account_code, account_instance_key)`  
3. `opening_account_evidence` (or equivalent): company_id, company_account_id, cutover_on, status UNKNOWN|VERIFIED_ZERO|AMOUNT, amount nullable, journal_entry_id nullable, UNIQUE (company_account_id, cutover_on)  
4. Advance tables as freeze-mapped (`biz.advance` if not present)  
5. Tax profile / snapshot / classification dimension columns as freeze-mapped  
6. FX snapshot table wiring if missing  
7. Correction linkage columns as freeze-mapped  

No V103. No destructive drops of posted evidence.
