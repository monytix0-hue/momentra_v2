package com.example.momentra.ui.shell.business.shared

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** DST-QA inline validation mirrors `validateTradingWrite` so the sheet blocks doomed POSTs. */
class DistributionCaptureValidationTest {

    private fun validate(input: DistributionCaptureValidation.Input) = DistributionCaptureValidation.validate(input)

    @Test
    fun payLaterSaleNeedsCustomer() {
        val errors = validate(DistributionCaptureValidation.Input(mode = "SALE", amount = "120000", paymentChoice = "Pay later"))
        assertEquals(DistributionQuickAddCopy.SALE_CUSTOMER_REQUIRED, errors["party"])
        assertEquals(1, errors.size)
    }

    @Test
    fun receivedSaleCanBeAnonymous() {
        assertTrue(validate(DistributionCaptureValidation.Input(mode = "SALE", amount = "120000", paymentChoice = "Received")).isEmpty())
    }

    @Test
    fun partPaidNeedsReceivedBelowTotal() {
        val errors = validate(
            DistributionCaptureValidation.Input(mode = "SALE", amount = "100", party = "Dealer B", paymentChoice = "Part paid", receivedAmount = "100"),
        )
        assertEquals("Received must be less than the total.", errors["received"])
    }

    @Test
    fun twoFieldsNeedAttention() {
        val errors = validate(DistributionCaptureValidation.Input(mode = "SALE", amount = "", paymentChoice = "Pay later"))
        assertEquals(setOf("amount", "party"), errors.keys)
        assertEquals("2 fields need attention · draft kept", DistributionQuickAddCopy.validationFooter(errors.size))
    }

    @Test
    fun collectionNeedsOpenSourceAndUpiReference() {
        val empty = validate(DistributionCaptureValidation.Input(mode = "COLLECTION", amount = "90000", hasOpenSource = false))
        assertEquals("Choose the open record this settles.", empty["source"])
        val upi = validate(
            DistributionCaptureValidation.Input(mode = "COLLECTION", amount = "90000", parentId = "inv-1091", method = "UPI"),
        )
        assertEquals("UPI reference is required.", upi["reference"])
        val ok = validate(
            DistributionCaptureValidation.Input(mode = "COLLECTION", amount = "90000", parentId = "inv-1091", method = "UPI", reference = "UTR 4471"),
        )
        assertTrue(ok.isEmpty())
    }

    @Test
    fun chequePaymentNeedsNumber() {
        val errors = validate(
            DistributionCaptureValidation.Input(mode = "PAYMENT", amount = "100000", parentId = "pur-2204", method = "Cheque"),
        )
        assertEquals("Cheque number is required.", errors["reference"])
        assertTrue(
            validate(DistributionCaptureValidation.Input(mode = "PAYMENT", amount = "100000", parentId = "pur-2204", method = "Cash")).isEmpty(),
        )
    }

    @Test
    fun expensePayLaterNeedsPayee() {
        val errors = validate(
            DistributionCaptureValidation.Input(mode = "SPEND", amount = "12500", paymentChoice = "Pay later", expenseCategory = "Logistics"),
        )
        assertEquals(setOf("party"), errors.keys)
    }

    @Test
    fun stockNeedsItemQuantityReason() {
        val errors = validate(
            DistributionCaptureValidation.Input(mode = "STOCK", stockAction = "Reduce", quantity = "0", stockReason = ""),
        )
        assertEquals(setOf("item", "quantity", "reason"), errors.keys)
        assertTrue(
            validate(
                DistributionCaptureValidation.Input(mode = "STOCK", item = "Mixer MX-200", stockAction = "Set current stock", quantity = "0", stockReason = "Stocktake"),
            ).isEmpty(),
        )
    }

    @Test
    fun returnNeedsEligibleSource() {
        val errors = validate(
            DistributionCaptureValidation.Input(mode = "RETURN", amount = "12000", hasOpenSource = false, returnReason = "Damage"),
        )
        assertEquals(setOf("source"), errors.keys)
    }

    // ORDER validation (DST-QA-11 / TRD-QA-11)

    @Test
    fun orderNeedsChannelOrParty() {
        val errors = validate(DistributionCaptureValidation.Input(mode = "ORDER"))
        assertEquals("Buyer / channel is required.", errors["channel"])
        assertTrue(validate(DistributionCaptureValidation.Input(mode = "ORDER", channel = "Shop A")).isEmpty())
        assertTrue(validate(DistributionCaptureValidation.Input(mode = "ORDER", party = "Dealer X")).isEmpty())
    }

    @Test
    fun orderInvalidStatusRejected() {
        val errors = validate(DistributionCaptureValidation.Input(mode = "ORDER", party = "Dealer", orderStatus = "UNKNOWN"))
        assertEquals("Choose an order status.", errors["orderStatus"])
    }

    // SHIPMENT / DELIVERY validation (DST-QA-12 / TRD-QA-12)

    @Test
    fun shipmentNeedsQuantity() {
        val errors = validate(DistributionCaptureValidation.Input(mode = "SHIPMENT"))
        assertEquals("Quantity is required.", errors["quantity"])
    }

    @Test
    fun shipmentZeroQuantityRejected() {
        val errors = validate(DistributionCaptureValidation.Input(mode = "SHIPMENT", quantity = "0"))
        assertEquals("Quantity is required.", errors["quantity"])
    }

    @Test
    fun shipmentInvalidStatusRejected() {
        val errors = validate(DistributionCaptureValidation.Input(mode = "SHIPMENT", quantity = "10", orderStatus = "UNKNOWN"))
        assertEquals("Choose a shipment status.", errors["shipmentStatus"])
    }

    @Test
    fun deliveryValidQuantityAccepted() {
        assertTrue(validate(DistributionCaptureValidation.Input(mode = "DELIVERY", quantity = "5", orderStatus = "DELIVERED")).isEmpty())
    }
}
