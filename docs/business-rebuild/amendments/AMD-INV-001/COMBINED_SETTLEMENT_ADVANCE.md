# Combined Settlement / Advance (DEC-FIN-OVERPAY-01)

## Command surface

Use existing **CollectMoney** / **PaySomeone** — no new public command unless already authorized. One atomic financial command.

## Customer collection (illustrative non-tax)

Dr CASH|BANK — total received  
Cr AR — allocated to obligations  
Cr CUSTOMER_ADVANCE — explicitly confirmed remainder

## Supplier payment (illustrative non-tax)

Dr AP — allocated  
Dr SUPPLIER_ADVANCE — explicitly confirmed remainder  
Cr CASH|BANK — total paid

## Invariants

Positive total; exact allocation reconciliation; eligible company account; same company; eligible party; compatible currency; journal-backed obligations; current outstanding; valid funding; **explicit excess confirmation**; eligible advance treatment; no duplicate cash/revenue/expense; no silent auto-allocation or silent advance.

## Risk and approval

1. Classify settlement component  
2. Classify advance component  
3. Classify whole-command total movement  

Combined risk = highest applicable approved component risk.  
Any matching D-12 approval requirement wins. Lower-risk cannot suppress higher-risk or applicable approval.

Bind approval to entire immutable payload, allocation lines, advance remainder, account, currency, party, source versions, tax evidence, component and whole-command risk evidence. Revalidate all at execution.

Missing evidence on either component → block entire posting. Unverified advance tax → block. No partial commit. Incomplete combined reversal → block correction path.