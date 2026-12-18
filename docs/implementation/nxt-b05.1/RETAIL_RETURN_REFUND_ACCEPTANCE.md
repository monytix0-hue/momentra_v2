# Retail returns and refunds (B05.1)

| Case | Verdict |
|---|---|
| Customer physical return against SALE_ISSUE movement | PASS (recon +1) |
| Supplier physical return against PURCHASE_RECEIPT | PASS (recon −2) |
| Automatic cash refund on ReturnGoods | Not performed (correct) |
| Independent GST on return | Prohibited (unchanged) |
| Full financial credit/refund matrix | Relies on B04.3 foundation; Retail-specific UX still PARTIAL |

B04.3 Gate A refund concurrency remains PASS.
