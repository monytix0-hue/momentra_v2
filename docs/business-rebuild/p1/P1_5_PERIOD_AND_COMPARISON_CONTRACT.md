# P1.5 Period and Comparison Contract

## Supported periods (10)

| periodId | label | timezone | inclusiveStart | exclusiveEnd |
|---|---|---|---|---|
| P-TODAY | Today | company_local | True | True |
| P-YDAY | Yesterday | company_local |  |  |
| P-WEEK | Current week |  |  |  |
| P-MONTH | Current month |  |  |  |
| P-QUARTER | Current quarter |  |  |  |
| P-FY | Current financial year |  |  |  |
| P-CUSTOM | Custom range |  |  |  |
| P-LIFETIME | Moment lifetime |  |  |  |
| P-ASOF | As-of date |  |  |  |
| P-PREV-EQ | Previous equivalent period |  |  |  |

## Rules

- Company-local timezone and configured financial-year rules.
- Inclusive start / exclusive end; business-effective date vs posting date vs event occurrence time.
- Partial current period vs full previous period must be explicitly labeled.
- Zero denominator → `NOT_COMPARABLE` / `NO_BASELINE` / `NEW_ACTIVITY` — never fabricate % growth.
- Corrections follow ledger correction/reversal semantics; comparisons use committed facts as-of watermark.

Registry: `metric-period-registry.json`.
