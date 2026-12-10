# Command Registry Delta

## New persistent commands (AMD-FIN-002)

| Command | Package |
|---|---|
| RecordOpeningCash | WP-P3.2 / F-P32-OPEN |
| RecordOpeningBank | WP-P3.2 / F-P32-OPEN |
| RecordSupplierAdvance | WP-P3.4 / F-P34-ADV |

Freeze baseline persistent 130 + 3 = **133** (subject to exact freeze count reconciliation).

## Freeze-persistent, newly executable

| Command | Notes |
|---|---|
| RecordCustomerAdvance | Was freeze-defined; activate executable |
| AllocateAdvance | Was freeze-defined; activate executable |
| CaptureFxSnapshot | F-P36 |
| ConfigureTaxProfile | F-P35 infrastructure |
| ResolveIncompleteTaxClassification | F-P35 |
| CorrectOrReversePostedRecord | F-P37 Finance-only paths |

UI-only actions remain non-persistent.
