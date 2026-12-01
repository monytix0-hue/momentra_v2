package com.example.momentra.ui.shell.business.shared

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** TRD-QA inline validation (`33:16306`) + server message → field mapping (mirrors backend `tradingFieldErrors`). */
class TradingCaptureValidationTest {

    private fun validate(input: DistributionCaptureValidation.Input) = TradingCaptureValidation.validate(input)

    @Test
    fun serverMessagesMapToFields() {
        val cases = mapOf(
            "UPI reference is required." to "reference",
            "Cheque number is required." to "reference",
            "Customer is required for Pay later or Part paid." to "party",
            "Supplier is required." to "party",
            "Due date is required for credit." to "dueDate",
            "Paid amount cannot exceed the total." to "received",
            "Add at least one item." to "lines",
            "Credit amount is required." to "amount",
            "Choose the open record this settles." to "source",
            "Supplier returns link to a purchase." to "source",
            "Choose an item." to "item",
            "Quantity received is required." to "quantity",
            "Return reason is required." to "reason",
            "Expense category is required." to "category",
        )
        cases.forEach { (message, key) -> assertEquals(message, key, TradingCaptureValidation.fieldForServerMessage(message)) }
    }

    @Test
    fun unrelatedOrBlankMessagesDoNotMap() {
        assertNull(TradingCaptureValidation.fieldForServerMessage(null))
        assertNull(TradingCaptureValidation.fieldForServerMessage(""))
        assertNull(TradingCaptureValidation.fieldForServerMessage("HTTP 500 Internal error"))
        assertNull(TradingCaptureValidation.fieldForServerMessage("Forbidden"))
    }

    @Test
    fun tradingPaymentNeedsSourceAndChequeNumber() {
        val noSource = validate(DistributionCaptureValidation.Input(mode = "PAYMENT", amount = "5000", hasOpenSource = false))
        assertEquals("Choose the open record this settles.", noSource["source"])
        val cheque = validate(DistributionCaptureValidation.Input(mode = "PAYMENT", amount = "5000", parentId = "pur-1", method = "Cheque"))
        assertEquals(setOf("reference"), cheque.keys)
        assertTrue(validate(DistributionCaptureValidation.Input(mode = "PAYMENT", amount = "5000", parentId = "pur-1", method = "Cheque", reference = "000123")).isEmpty())
    }

    @Test
    fun tradingExpenseUpiNeedsReference() {
        val errors = validate(DistributionCaptureValidation.Input(mode = "SPEND", amount = "1200", expenseCategory = "Freight", method = "UPI"))
        assertEquals("UPI reference is required.", errors["reference"])
        assertTrue(validate(DistributionCaptureValidation.Input(mode = "SPEND", amount = "1200", expenseCategory = "Freight", method = "Cash")).isEmpty())
    }

    @Test
    fun tradingReturnNeedsSourceAmountAndReason() {
        val errors = validate(DistributionCaptureValidation.Input(mode = "RETURN", hasOpenSource = false))
        assertEquals(setOf("source", "amount", "reason"), errors.keys)
        assertEquals("3 fields need attention · draft kept", DistributionQuickAddCopy.validationFooter(errors.size))
    }

    @Test
    fun tradingStockSetAllowsZeroButAdjustDoesNot() {
        assertTrue(validate(DistributionCaptureValidation.Input(mode = "STOCK", item = "Rice 25kg", quantity = "0", stockAction = "Set count", stockReason = "Count")).isEmpty())
        val adjust = validate(DistributionCaptureValidation.Input(mode = "STOCK", item = "Rice 25kg", quantity = "0", stockAction = "Adjust", stockReason = "Damage"))
        assertEquals("Quantity is required.", adjust["quantity"])
    }

    @Test
    fun referenceFieldShowsForUpiAndChequeOnTrading() {
        // Reference is method-driven (UPI/Cheque), not distribution-gated.
        assertTrue(opsQaShowsReference(distribution = false, methodLabel = "UPI"))
        assertTrue(opsQaShowsReference(distribution = false, methodLabel = "Cheque"))
        assertFalse(opsQaShowsReference(distribution = false, methodLabel = "Cash"))
        assertFalse(opsQaShowsReference(distribution = false, methodLabel = null))
        assertFalse(opsQaShowsReference(distribution = true, methodLabel = "Cash"))
        assertTrue(opsQaShowsReference(distribution = true, methodLabel = "UPI"))
    }
}
