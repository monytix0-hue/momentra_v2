# FINAL_PRODUCT_DECISIONS_REQUIRED

**Scope:** Genuine unresolved decisions only.  
**Do not reopen:** AMD-D12-001, AMD-FIN-001, AMD-FIN-002, AMD-INV-001, DEC-FIN-OVERPAY-01.

| Proposed ID | Frozen source | Missing authority | Alternatives | Recommended | Accounting example | Schema | Command | Acceptance | Security | Downstream | Statutory review? |
|-------------|---------------|-------------------|--------------|-------------|-------------------|--------|---------|------------|----------|------------|-------------------|
| DEC-INT-GRNI-01 | P3.2/P4.6 acquisition; INV-GATE GRNI block | GRNI LIABILITY role + JT | (a) GRNI liability (b) omit GRNI / double AP (reject) | **(a) GRNI liability** | Dr INV/Cr GRNI; Dr GRNI/Cr AP | +role, match tables | Receipt/Invoice match | Unblock GRNI ATCs | Segregation on match approve | P3.8/P4.9 | Tax lines yes |
| DEC-INT-IBR-01 | Invoice-before-receipt | Mechanism without new asset | (a) qty-incomplete AP + receipt then match (b) invent unreceived asset (reject invent) | **(a)** | AP open; receipt GRNI then match | status flags | Invoice/Receipt | IBR ATCs | Same as AP | GRNI | Yes if tax |
| DEC-INT-PRICE-VAR-01 | Price mismatch on match | Variance destination | (a) P&L variance (b) inventory absorb (c) block | **(a) or block** — product pick | Dr/Cr variance | variance acct | Match | Price ATCs | Approval optional | GRNI | Maybe |
| DEC-INT-ADJ-ACCT-01 | AdjustStock write-off block | INVENTORY_LOSS / GAIN | (a) add both (b) single net (c) expense-only | **(a) both** | Dr LOSS/Cr INV; Dr INV/Cr GAIN | +2 roles | AdjustStock | Write-off ATCs | Approval for write-off | P4.8/P4.9 | No |
| DEC-INT-EXP-CLEAR-01 | JT_PRODUCTION_COST; D-05 | Classification + zero residual | (a) clearing liability (b) contra-expense | **(a)** align D-05 | Dr WIP/Cr EXPENSE_CLEARING | +role rules | AllocateProductionCost (shared) | Cost conservation | Owner restrictions | P4/P7 split | No |
| DEC-INT-CORR-PHYS-01 | CorrectPhysicalMovement freeze | Executable contract + ordering | (a) source-linked reverse/replace (b) silent restack (reject) | **(a)** | Reverse then replace journals | correction mov type | CorrectPhysicalMovement | All corr ATCs | Approval + audit | Reservations/FIFO | Tax/FX evidence |
| DEC-INT-WIP-SPLIT-01 | Industry dependency | P4 vs P7 boundary | (a) shared infra P4 (b) wait for P7 | **(a)** | Same JT_PRODUCTION_COST | none beyond EXP_CLEAR | Shared allocate | Shared ATCs only | — | Unblocks P7 entry review | No |

**Not listed:** DEC-FIN-OVERPAY-01 (approved — implementation/acceptance gap only).
