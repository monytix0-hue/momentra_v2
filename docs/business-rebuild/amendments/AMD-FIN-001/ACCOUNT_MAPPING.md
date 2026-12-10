# Account Mapping

| Role | Code | Class | Notes |
|---|---|---|---|
| Opening AR | AR | ASSET | Company-enabled required |
| Opening AP | AP | LIABILITY | Company-enabled required |
| Opening offset | EQUITY | EQUITY | Distinguised via opening_classification |
| Forbidden | SUSPENSE, SALES, EXPENSE, CASH, BANK | — | Not used for opening AR/AP |

Company accounts provisioned via enableCompanyAccounts before assertJournalAccountEligible.
