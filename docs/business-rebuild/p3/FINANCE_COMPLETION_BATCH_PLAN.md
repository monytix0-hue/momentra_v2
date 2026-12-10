# Finance Completion Batch Plan

Preserve all 64 frozen WP IDs. No dependency bypass. Production posting remains gated.

## Recommended batches

### Batch F-CORR (immediate, checkpointed)

- Opening risk UNAVAILABLE correction  
- WP-P3.4 settlement foundation (CollectMoney/PaySomeone)

### Batch F-P32-OPEN (needs DEC-FIN-OPEN-*)

- Opening cash/bank commands + templates  
- Funding availability policy binding  
- Then reconsider `business-v1-p3-2-complete`

### Batch F-P34-ADV (needs DEC-FIN-ADV-* / ALLOC-*)

- RecordCustomerAdvance + AllocateAdvance  
- Multi-obligation allocation  
- Then reconsider `business-v1-p3-4-complete`

### Batch F-P35-TAX (needs tax account + statutory decisions; REL-STAT-01)

- ConfigureTaxProfile / ResolveIncompleteTaxClassification  
- Tax snapshots on commercial engines when activated  
- Parallelizable design vs F-P34-ADV after account taxonomy locked

### Batch F-P36-FX

- CaptureFxSnapshot wiring  
- Preserve JT_FX_DIFFERENCE_BLOCKED  

### Batch F-P37-CORR

- CorrectOrReversePostedRecord for finance/settlement  
- Depends on posted artifacts from prior batches  

### Batch F-P38-GATE

- Integrity matrix execution  
- Depends on F-P32…F-P37 mandatory rows  

### Parallelism

- Docs/decision drafting for tax/FX/corrections can proceed in parallel  
- Shared files: command-registry, events, migrations, journal-foundation — serialize migrations  
- P4 inventory engines stay out of Finance batches  

## Activation gates

- Command-specific: fail closed if deps missing  
- Release: nine REL-* unchanged; workers/schedulers disabled  
- No emergency activation  
