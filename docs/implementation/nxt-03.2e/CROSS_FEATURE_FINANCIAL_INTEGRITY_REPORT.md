# CROSS_FEATURE_FINANCIAL_INTEGRITY_REPORT

**Package:** NXT-03.2E  
**Authority:** persisted finance rows, not native arithmetic.

## Expenses and budgets

Budget `actualSpend` reads POSTED PERSONAL expenses joined through `finance.personal_expense_context`. Isolated suite: expense `80.00` produced `actualSpend` `80` and `remainingAmount` `920` on a `1000` INR budget.

## Refunds and utilization

Refund HTTP 201, matching 03.2A. Dump refund `30.00` reduced `actualSpend` to `50.0000`. Refund stays on the original financial account. Activity wrote `REFUND_RECORDED`.

## Voids and utilization

Voided expense `20.00` did not increase utilization. `actualSpend` remained `50`.

## Currency

USD expense `9.00` on a USD account did not change the INR budget. No conversion was applied.

## Bills and financial accounts

Create may omit `financialAccountId`. Mark-paid without a selected or stored account returns 400 and does not substitute Primary Cash. Dump payment used account `5b4c5211-720f-4d03-b055-73961582b694`.

## Bill payments and expenses

Mark-paid creates one life expense with origin `BILL_PAYMENT`. Replay returned the same `paymentExpenseId`. Database payment count remained 1. Pulse INR spend after expense `80`, refund `30` and bill `42` was `92.0000`.

## Goals and contributions

Goal target amount is informational. Progress comes from milestone check-ins. Save money remains a savings movement, not a goal contribution command. No transfer was created for the dump goal.

## Goal milestones and Activity

PERSONAL milestone create wrote `MILESTONE_RECORDED` in the command transaction. Dump Activity contained exactly that milestone row plus the expense, refund and bill-payment expense rows.

## Personal Pulse and persisted records

`GET /v1/personal/pulse` attached:

- `planningBudgets` remaining `908.0000`
- `planningGoals` progress `100.0000`
- `planningBills` empty after the dump bill was PAID

Pulse remains a read model. It did not become a second Activity writer.

## Native

Native remaining mapping reads `planningBudgets[0].remainingAmount` when present. The installed APK talks to production HTTPS. Pulse banners recorded `budgets HTTP 404`, `bills HTTP 404` and `goals HTTP 404`. Native remaining therefore fell back to empty/zero display. Full native backend E2E remains NXT-03.2F.
