package com.example.momentra.ui.shell.business.service

import com.example.momentra.data.api.ConsumerClientHistoryDto
import com.example.momentra.data.api.ConsumerCreditDto
import com.example.momentra.data.api.ConsumerDepositSummaryDto
import com.example.momentra.data.api.ConsumerLowStockDto
import com.example.momentra.data.api.ConsumerP1ProjectionDto
import com.example.momentra.data.api.ConsumerPackageBalanceDto
import com.example.momentra.data.api.ConsumerResourceScheduleDto
import com.example.momentra.data.api.ConsumerScheduleEntryDto
import com.example.momentra.data.api.ConsumerServiceInvoiceDto
import com.example.momentra.data.api.ConsumerSlotDto
import com.example.momentra.data.api.ConsumerSlotGridDto
import com.example.momentra.data.api.ConsumerSplitPaymentBody
import com.example.momentra.data.api.ConsumerStaffPerformanceDto
import com.example.momentra.data.api.ConsumerWidgetDetailDto
import com.example.momentra.data.api.ConsumerWinBackDto
import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingLineBody
import com.example.momentra.data.api.OperatingMasterDto
import java.math.BigDecimal
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Consumer Services (BrightCare) P1 — pure rules behind the capture, master and View-all UI. */
class ConsumerServiceP1Test {
    private val haircut = OperatingMasterDto(
        id = "svc-1",
        kind = "SERVICE",
        name = "Haircut",
        payload = mapOf("durationMinutes" to 45.0, "sacCode" to "999721"),
    )
    private val spa = OperatingMasterDto(
        id = "svc-2",
        kind = "SERVICE",
        name = "Spa 5-pack",
        payload = mapOf("packageSessions" to 5.0, "packageValidityDays" to 90.0),
    )
    private val serum = OperatingMasterDto(id = "sku-1", kind = "SKU", name = "Hair serum", unit = "pc", sellPrice = "250")
    private val masters = listOf(haircut, spa, serum, OperatingMasterDto(id = "st-1", kind = "STAFF", name = "Nisha"))

    @Test
    fun serviceMasterDrivesDurationSacAndPackageDefaults() {
        assertEquals(45, ConsumerP1.durationForService(masters, null, "haircut"))
        assertEquals(45, ConsumerP1.durationForService(masters, "svc-1", null))
        assertNull(ConsumerP1.durationForService(masters, null, "Facial"))
        assertEquals("999721", ConsumerP1.sacForService(masters, "svc-1", null))
        assertTrue(ConsumerP1.isPackageService(spa))
        assertFalse(ConsumerP1.isPackageService(haircut))
        assertEquals(5 to 90, ConsumerP1.packageDefaults(spa))
    }

    @Test
    fun masterExtrasValidateLikeTheServer() {
        val ok = ConsumerP1.MasterExtras(
            durationMinutes = "45",
            sacCode = "999721",
            packageSessions = "5",
            recipe = listOf(ConsumerP1.RecipeLine("c-1", "Shampoo", "0.05", "L")),
        )
        assertTrue(ConsumerP1.validateMasterExtras("SERVICE", ok).isEmpty())
        val payload = ConsumerP1.masterPayloadExtras("SERVICE", ok)
        assertEquals(45, payload["durationMinutes"])
        assertEquals("999721", payload["sacCode"])
        assertEquals(1, (payload["consumablesRecipe"] as List<*>).size)
        assertTrue(ConsumerP1.validateMasterExtras("SERVICE", ok.copy(durationMinutes = "2")).containsKey("durationMinutes"))
        assertTrue(ConsumerP1.validateMasterExtras("SERVICE", ok.copy(sacCode = "ABC")).containsKey("sacCode"))
        assertTrue(ConsumerP1.validateMasterExtras("STAFF", ConsumerP1.MasterExtras(durationMinutes = "30")).containsKey("durationMinutes"))
        assertTrue(ConsumerP1.validateMasterExtras("STAFF", ConsumerP1.MasterExtras(commissionRatePct = "120")).containsKey("commissionRatePct"))
        assertTrue(ConsumerP1.validateMasterExtras("STAFF", ConsumerP1.MasterExtras(commissionRatePct = "12.5")).isEmpty())
        assertTrue(ConsumerP1.validateMasterExtras("CONSUMABLE", ConsumerP1.MasterExtras(reorderLevel = "1.5")).isEmpty())
        assertTrue(ConsumerP1.validateMasterExtras("STAFF", ConsumerP1.MasterExtras(reorderLevel = "2")).containsKey("reorderLevel"))
        val dup = ok.copy(recipe = ok.recipe + ok.recipe)
        assertTrue(ConsumerP1.validateMasterExtras("SERVICE", dup).containsKey("consumablesRecipe"))
        val roundTrip = ConsumerP1.extrasFromPayload(mapOf("commissionRatePct" to "10", "commissionOnTips" to true))
        assertEquals("10", roundTrip.commissionRatePct)
        assertTrue(roundTrip.commissionOnTips)
    }

    @Test
    fun slotAvailabilityUsesTheIstGrid() {
        val grid = ConsumerSlotGridDto(
            day = "2026-12-02",
            staff = listOf(
                ConsumerResourceScheduleDto(
                    name = "Nisha",
                    slots = listOf(
                        ConsumerSlotDto("2026-12-02T05:00:00.000Z", "2026-12-02T05:30:00.000Z", "10:30", free = false, eventId = "b1"),
                        ConsumerSlotDto("2026-12-02T05:30:00.000Z", "2026-12-02T06:00:00.000Z", "11:00", free = true),
                        ConsumerSlotDto("2026-12-02T06:00:00.000Z", "2026-12-02T06:30:00.000Z", "11:30", free = true),
                    ),
                ),
            ),
        )
        val busy = ConsumerP1.slotAvailability(grid, "Nisha", null, "2026-12-02T10:45:00+05:30", 30)
        assertNotNull(busy)
        assertFalse(busy!!.free)
        assertEquals(ConsumerCapture.STAFF_OVERLAP, busy.message)
        val free = ConsumerP1.slotAvailability(grid, "Nisha", null, "2026-12-02T11:00:00+05:30", 60)
        assertTrue(free!!.free)
        assertNull(ConsumerP1.slotAvailability(grid, "Nisha", null, "2026-12-03T11:00:00+05:30", 30))
        assertEquals(listOf("11:00", "11:30"), ConsumerP1.freeSlotLabels(grid, "nisha"))
    }

    @Test
    fun chargeExtrasRideInTheContractAndPreviewTheBill() {
        val lines = listOf(
            OperatingLineBody(itemName = "Haircut", quantity = "1", unit = "service", unitPrice = "1000", masterId = "svc-1"),
            ConsumerP1.retailLine(serum, "2", null),
        )
        assertEquals("RETAIL", lines[1].lineKind)
        assertEquals("sku-1", lines[1].itemMasterId)
        val extras = ConsumerP1.ChargeExtras(
            tipAmount = "50",
            billDiscountAmount = "100",
            split = listOf(ConsumerP1.SplitPart("UPI", "1000"), ConsumerP1.SplitPart("CASH", "450")),
        )
        val gross = ConsumerP1.grossOf(null, lines)
        assertEquals(0, BigDecimal("1500").compareTo(gross))
        val payable = ConsumerP1.payablePreview(gross, extras)!!
        assertEquals(0, BigDecimal("1450").compareTo(payable))
        assertNull(ConsumerP1.splitMismatch(extras, payable))
        assertEquals("Split payments must add up to the amount received.", ConsumerP1.splitMismatch(extras, BigDecimal("1300")))
        val draft = ConsumerCapture.chargeDraft(
            ConsumerCapture.ChargeInput(
                entryMode = "Walk-in charge · Itemized",
                amount = null,
                lines = lines,
                paymentState = "Collect now",
                counterpartyName = "Maya",
                p1 = extras,
                serviceMasterId = "svc-1",
                sacCode = "999721",
            ),
        )
        val contract = draft!!.contract!!
        assertEquals("50", contract.tipAmount)
        assertEquals("100", contract.billDiscountAmount)
        assertEquals(listOf(ConsumerSplitPaymentBody("UPI", "1000"), ConsumerSplitPaymentBody("CASH", "450")), contract.splitPayments)
        assertEquals("svc-1", contract.serviceMasterId)
        assertEquals("999721", contract.sacCode)
        assertNull(contract.packageRedemption)
    }

    @Test
    fun chargeExtrasRejectBadInput() {
        val gross = BigDecimal("500")
        assertTrue(ConsumerP1.validateChargeExtras(ConsumerP1.ChargeExtras(tipAmount = "-5"), gross, "Collect now", "Maya").containsKey("tipAmount"))
        assertTrue(ConsumerP1.validateChargeExtras(ConsumerP1.ChargeExtras(billDiscountAmount = "600"), gross, "Collect now", "Maya").containsKey("billDiscountAmount"))
        assertTrue(ConsumerP1.validateChargeExtras(ConsumerP1.ChargeExtras(customerCreditApplied = "300"), gross, "Collect now", "Maya", BigDecimal("200")).containsKey("customerCreditApplied"))
        assertTrue(ConsumerP1.validateChargeExtras(ConsumerP1.ChargeExtras(customerCreditApplied = "100"), gross, "Collect now", null).containsKey("customerCreditApplied"))
        assertTrue(ConsumerP1.validateChargeExtras(ConsumerP1.ChargeExtras(split = listOf(ConsumerP1.SplitPart("UPI", "100"))), gross, "Pay later", "Maya").containsKey("splitPayments"))
        assertTrue(ConsumerP1.validateChargeExtras(ConsumerP1.ChargeExtras(redeemGrantEventId = "g1", sellPackage = true), gross, "Collect now", "Maya").containsKey("packageRedemption"))
        val retail = listOf(ConsumerP1.retailLine(serum, "1", "250"))
        assertTrue(ConsumerP1.validateChargeExtras(ConsumerP1.ChargeExtras(), gross, "Collect now", "Maya", lines = retail, itemized = false).containsKey("retailLine"))
    }

    @Test
    fun packageRedemptionPostsAZeroQuickChargeWithTheNextSession() {
        val block = ConsumerP1ProjectionDto(
            packages = listOf(
                ConsumerPackageBalanceDto(grantEventId = "g1", customer = "Maya", title = "Spa 5-pack", totalSessions = 5, usedSessions = 2, remainingSessions = 3, label = "2 of 5 used"),
                ConsumerPackageBalanceDto(grantEventId = "g2", customer = "Maya", title = "Old", totalSessions = 5, usedSessions = 5, remainingSessions = 0),
                ConsumerPackageBalanceDto(grantEventId = "g3", customer = "Ravi", title = "Spa", totalSessions = 5, usedSessions = 0, remainingSessions = 5),
            ),
            credits = listOf(ConsumerCreditDto("Maya", "300.0000")),
        )
        val redeemable = ConsumerP1.redeemablePackages(block, " maya ")
        assertEquals(listOf("g1"), redeemable.map { it.grantEventId })
        assertEquals(3, ConsumerP1.nextSession(redeemable.first()))
        assertEquals(0, BigDecimal("300").compareTo(ConsumerP1.creditBalance(block, "Maya")))
        assertEquals(0, BigDecimal.ZERO.compareTo(ConsumerP1.creditBalance(block, "Ravi")))
        val draft = ConsumerCapture.chargeDraft(
            ConsumerCapture.ChargeInput(
                entryMode = "From booking",
                amount = null,
                paymentState = "Collect now",
                counterpartyName = "Maya",
                p1 = ConsumerP1.ChargeExtras(redeemGrantEventId = "g1", redeemNextSession = 3),
            ),
        )
        assertEquals("0", draft!!.amount)
        assertEquals("g1", draft.contract!!.packageRedemption!!.grantEventId)
        assertEquals(3, draft.contract!!.packageRedemption!!.sessionNumber)
        val sold = ConsumerP1.applyChargeExtras(
            com.example.momentra.data.api.OperatingContractBody(entryMode = "QUICK"),
            ConsumerP1.ChargeExtras(sellPackage = true, packageMasterId = "svc-2"),
        )
        assertEquals("svc-2", sold.packageGrant!!.packageMasterId)
        assertNull(sold.packageGrant!!.totalSessions)
    }

    @Test
    fun cancelFeeAndDepositDispositionMirrorTheServer() {
        val refund = ConsumerP1.feePreview(BigDecimal("500"), BigDecimal("200"), "Refund balance")
        assertEquals(0, BigDecimal("200").compareTo(refund.retained))
        assertEquals(0, BigDecimal("300").compareTo(refund.refunded))
        val credit = ConsumerP1.feePreview(BigDecimal("500"), BigDecimal("100"), "CREDIT")
        assertEquals(0, BigDecimal("400").compareTo(credit.credited))
        val forfeit = ConsumerP1.feePreview(BigDecimal("500"), null, "Forfeit deposit")
        assertEquals(0, BigDecimal("500").compareTo(forfeit.retained))
        val over = ConsumerP1.feePreview(BigDecimal("500"), BigDecimal("700"), "REFUND")
        assertEquals(0, BigDecimal("200").compareTo(over.feeDue))
        val noDeposit = ConsumerP1.feePreview(null, BigDecimal("150"), null)
        assertEquals(0, BigDecimal("150").compareTo(noDeposit.feeDue))

        val booking = OperatingActivityDto(id = "b1", eventType = "APPOINTMENT", title = "Haircut", status = "BOOKED", counterpartyName = "Maya", version = 3)
        val needsChoice = ConsumerCapture.validateStatus(
            ConsumerCapture.StatusInput(action = "Cancel", bookingId = "b1", booking = booking, cancel = ConsumerP1.CancelExtras(), hasDeposit = true),
        )
        assertTrue(needsChoice.containsKey("depositDisposition"))
        val draft = ConsumerCapture.statusDraft(
            ConsumerCapture.StatusInput(
                action = "No-show",
                bookingId = "b1",
                booking = booking,
                cancel = ConsumerP1.CancelExtras(disposition = "Keep as credit", fee = "200"),
                hasDeposit = true,
            ),
        )
        val contract = draft!!.contract!!
        assertEquals("NO_SHOW", contract.appointmentAction)
        assertEquals("CREDIT", contract.depositDisposition)
        assertEquals("200", contract.noShowFee)
        assertNull(contract.cancellationFee)
        val start = ConsumerCapture.statusDraft(
            ConsumerCapture.StatusInput(action = "Start", bookingId = "b1", booking = booking, cancel = ConsumerP1.CancelExtras(disposition = "REFUND", fee = "50")),
        )
        assertNull(start!!.contract!!.depositDisposition)
        val activity = listOf(
            booking,
            OperatingActivityDto(id = "d1", eventType = "COLLECTION", parentEventId = "b1", amount = "500.0000"),
            OperatingActivityDto(id = "d2", eventType = "COLLECTION", parentEventId = "b1", amount = "100.0000", approvalStatus = "REJECTED"),
        )
        assertEquals(0, BigDecimal("500").compareTo(ConsumerP1.depositOn(activity, "b1")))
    }

    @Test
    fun refundQuickActionPostsAReturnWithADisposition() {
        val charge = OperatingActivityDto(id = "c1", eventType = "SERVICE", title = "Haircut", amount = "1000.0000", counterpartyName = "Maya", channelName = "Walk-in")
        val booking = OperatingActivityDto(id = "b1", eventType = "APPOINTMENT", title = "Spa", counterpartyName = "Ravi")
        val deposit = OperatingActivityDto(id = "d1", eventType = "COLLECTION", parentEventId = "b1", amount = "300.0000")
        assertEquals(listOf("c1", "b1"), ConsumerP1.refundTargets(listOf(charge, booking, deposit)).map { it.id })
        val missing = ConsumerP1.validateRefund(ConsumerP1.RefundInput(parentEventId = "c1", parent = charge, amount = "100", disposition = null))
        assertTrue(missing.containsKey("refundDisposition"))
        val tooMuch = ConsumerP1.validateRefund(ConsumerP1.RefundInput(parentEventId = "c1", parent = charge, amount = "1200", disposition = "Cash refund"))
        assertTrue(tooMuch.containsKey("amount"))
        val cash = ConsumerP1.refundDraft(ConsumerP1.RefundInput(parentEventId = "c1", parent = charge, amount = "300", disposition = "Cash refund", method = "upi"))!!
        assertEquals("RETURN", cash.eventType)
        assertEquals("c1", cash.parentEventId)
        assertEquals("PAID", cash.paymentStatus)
        assertEquals("Maya", cash.counterpartyName)
        assertEquals("CASH_REFUND", cash.contract!!.refundDisposition)
        assertEquals("UPI", cash.contract!!.paymentMethod)
        assertEquals("CUSTOMER", cash.contract!!.returnDirection)
        assertEquals("NOT_RETURNED", cash.contract!!.goodsOutcome)
        val credit = ConsumerP1.refundDraft(ConsumerP1.RefundInput(parentEventId = "c1", parent = charge, amount = "200", disposition = "Customer credit"))!!
        assertEquals("NONE", credit.paymentStatus)
        assertEquals("Credit note", credit.title)
        assertNull(credit.contract!!.paymentMethod)
        val anonymous = charge.copy(counterpartyName = null)
        assertTrue(ConsumerP1.validateRefund(ConsumerP1.RefundInput(parentEventId = "c1", parent = anonymous, amount = "100", disposition = "Customer credit")).containsKey("counterpartyName"))
        assertTrue(ConsumerCapture.canSave("RETURN", ConsumerCapture.SaveForm(refund = ConsumerP1.RefundInput(parentEventId = "c1", parent = charge, amount = "100", disposition = "Cash refund"))))
        assertFalse(ConsumerCapture.canSave("RETURN", ConsumerCapture.SaveForm()))
    }

    @Test
    fun invoiceRowsShowSequentialNumberSacTipDiscountAndSplit() {
        val rows = ConsumerP1.invoiceRows(
            ConsumerServiceInvoiceDto(
                invoiceNumber = "SVC-2026-0001",
                sacCode = "999721",
                grossAmount = "1500.0000",
                billDiscountAmount = "100.0000",
                tipAmount = "50.0000",
                depositApplied = "300.0000",
                splitPayments = listOf(ConsumerSplitPaymentBody("UPI", "1150.0000")),
            ),
            "INR",
        ).toMap()
        assertEquals("SVC-2026-0001", rows["Invoice"])
        assertEquals("999721", rows["SAC"])
        assertEquals("₹50.00", rows["Tip (not taxed)"])
        assertEquals("−₹100.00", rows["Bill discount"])
        assertEquals("₹300.00", rows["Deposit applied"])
        assertEquals("₹1150.00", rows["Paid · UPI"])
        assertTrue(ConsumerP1.invoiceRows(null, "INR").isEmpty())
    }

    @Test
    fun viewAllCardsCoverScheduleStaffStockPackagesAndWinBack() {
        val detail = ConsumerWidgetDetailDto(
            schedule = listOf(ConsumerScheduleEntryDto(eventId = "b1", title = "Haircut", clientName = "Maya", staffName = "Nisha", startLabel = "10:30", endLabel = "11:15")),
            slotGrid = ConsumerSlotGridDto(day = "2026-12-02", staff = listOf(ConsumerResourceScheduleDto(name = "Nisha", bookedMinutes = 45, freeSlots = 22))),
            staff = listOf(ConsumerStaffPerformanceDto(staffName = "Nisha", bookedMinutes = 105, completedMinutes = 45, completionPct = 43, commissionEarned = "100.0000", commissionRatePct = "10", tips = "50.0000")),
            lowStock = listOf(ConsumerLowStockDto(masterId = "c1", itemName = "Shampoo", unit = "L", onHand = 0.97, reorderLevel = 1.0, shortBy = 0.03)),
            packages = listOf(ConsumerPackageBalanceDto(grantEventId = "g1", customer = "Maya", title = "Spa 5-pack", label = "2 of 5 used")),
            credits = listOf(ConsumerCreditDto("Maya", "300.0000")),
            deposits = ConsumerDepositSummaryDto(retained = "200.0000", refunded = "300.0000"),
            clients = listOf(ConsumerClientHistoryDto(clientName = "Maya", visits = 2, lastVisit = "2026-11-25", daysSinceLastVisit = 7)),
            winBack = ConsumerWinBackDto(
                over30 = listOf(ConsumerClientHistoryDto(clientName = "Ravi", visits = 1, daysSinceLastVisit = 45)),
                over60 = listOf(ConsumerClientHistoryDto(clientName = "Asha", visits = 1, daysSinceLastVisit = 92)),
            ),
        )
        val cards = ConsumerP1.viewAllCards(detail, "INR")
        val titles = cards.map { it.title }
        assertEquals(
            listOf(
                "Today's schedule (IST)",
                "Slot availability · 2026-12-02",
                "Staff utilization & commission",
                "Low stock (reorder level)",
                "Packages",
                "Customer credit",
                "Cancel / no-show deposits",
                "Client visit history",
                "Win-back · 30+ days",
                "Win-back · 60+ days",
            ),
            titles,
        )
        assertTrue(cards[2].rows.first().second.contains("commission ₹100.00 @ 10%"))
        assertEquals("WARNING", cards[3].tone)
        assertEquals("NEGATIVE", cards.last().tone)
        assertTrue(ConsumerP1.viewAllCards(null, "INR").isEmpty())
        val hidden = ConsumerP1.viewAllCards(ConsumerWidgetDetailDto(deposits = ConsumerDepositSummaryDto()), "INR")
        assertTrue("hidden finance never shows zeros", hidden.isEmpty())
    }
}
