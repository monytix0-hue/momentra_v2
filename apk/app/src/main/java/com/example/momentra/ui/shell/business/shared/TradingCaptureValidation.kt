package com.example.momentra.ui.shell.business.shared

/**
 * TRD-QA inline validation (`33:16306`) for Trading · Northstar and Distribution.
 *
 * Client checks run through [DistributionCaptureValidation] (both verticals share the trading
 * contract). This maps a server 400 message onto the same field keys so a rejected save paints
 * the exact field red. Mirrors backend `tradingFieldErrors` (`operating-trading-contract.ts`),
 * which also returns `details.fieldErrors`; the message is the backward-compatible contract.
 * iOS twin: `TradingCaptureValidation` in `DistributionCaptureValidation.swift`.
 */
object TradingCaptureValidation {

    private val FIELD_FOR_MESSAGE: List<Pair<Regex, String>> = listOf(
        Regex("^(UPI reference|Cheque number) is required\\.") to "reference",
        Regex("^Customer is required for Pay later") to "party",
        Regex("^A named buyer is required") to "party",
        Regex("^Supplier is required\\.") to "party",
        Regex("^Payee is required") to "party",
        Regex("^Buyer or channel is required\\.") to "party",
        Regex("^Due date is required") to "dueDate",
        Regex("^Part paid must be more than zero") to "received",
        Regex("^Paid amount cannot exceed the total\\.") to "received",
        Regex("^Sales channel is required\\.") to "channel",
        Regex("^(Add at least one item|Each item needs)") to "lines",
        Regex("^(Credit amount|Amount) is required\\.") to "amount",
        Regex("^Allocations must add up to the amount\\.") to "amount",
        Regex("^Return cannot exceed the remaining (open|returnable) amount\\.") to "amount",
        Regex("^Choose the open record this settles\\.") to "source",
        Regex("^Choose an open posted record\\.") to "source",
        Regex("^That is more than the amount still open\\.") to "source",
        Regex("^Choose the source sale or purchase\\.") to "source",
        Regex("^Choose a posted source on this moment\\.") to "source",
        Regex("^(Customer|Supplier) returns link to a") to "source",
        Regex("^Nothing remains (open|returnable) on that source\\.") to "source",
        Regex("^Choose an item\\.") to "item",
        Regex("^Quantity (received )?is required") to "quantity",
        Regex("^(Choose a reason|Return reason is required)\\.") to "reason",
        Regex("^Expense category is required\\.") to "category",
        Regex("^Outgoing delivery must link to a posted sale\\.") to "source",
        Regex("^Incoming delivery must link to a posted purchase\\.") to "source",
        Regex("^Nothing remains to deliver on that source\\.") to "source",
        Regex("^That delivery exceeds what is still (undelivered|unreceived)\\.") to "quantity",
        Regex("^Partial receipt applies to one line at a time") to "quantity",
    )

    /** Field key for a server validation message, or null when it is not about one field. */
    fun fieldForServerMessage(message: String?): String? {
        val text = message?.trim().orEmpty()
        if (text.isEmpty()) return null
        return FIELD_FOR_MESSAGE.firstOrNull { (pattern, _) -> pattern.containsMatchIn(text) }?.second
    }

    /** Trading runs the same client checks as Distribution (shared backend contract). */
    fun validate(input: DistributionCaptureValidation.Input): Map<String, String> =
        DistributionCaptureValidation.validate(input)
}
