# STATUTORY_DEPENDENCY_MATRIX

**REL-STAT-01:** OPEN (do not weaken or close).  
**HEAD:** `70d67a46`

## Affected command paths

| Topic | Commands / paths | Class |
|-------|------------------|-------|
| India GST advance taxation | ApplyAdvance*, Settle*, Record*Invoice with advance | C → D |
| Registration-sensitive transfers | TransferStock / CompleteTransfer across registrations | C |
| Place-of-supply rules | Invoice/tax fact resolution | C → D |
| Tax recoverability | Invoice match, GRNI tax lines, expense tax | B → C |
| Statutory returns and corrections | Tax return exports; CorrectJournal tax lines | D |
| International unsupported tax | FX+tax foreign supplies | C (fail-closed) |

## Separation

| Class | Meaning | Blocks P3.8/P4.9? |
|-------|---------|-------------------|
| **A** Independent operational infrastructure | Locations, FIFO qty, reservations, non-tax journals | No |
| **B** Manual tax evidence paths | Operator-supplied tax facts without auto statutory claim | Partial — OK if fail-closed on auto |
| **C** Statutory posting paths | Auto GST/recoverability postings | **Yes** for completion claims that assert statutory correctness |
| **D** Statutory reporting / compliance claims | Returns, filings, “GST complete” release language | **Yes** — REL-STAT-01 |

## Genuine blockers for full P3.8 / P4.9 under frozen contracts

1. Any acceptance claiming India GST advance auto-taxation.  
2. Registration-sensitive transfer tax postings.  
3. Recoverability auto-classification without statutory authority.  
4. Release language implying compliance completeness.  

Operational shared-engine batches C1–C6 may proceed with **fail-closed** statutory branches; they cannot mark REL-STAT-01 closed.
