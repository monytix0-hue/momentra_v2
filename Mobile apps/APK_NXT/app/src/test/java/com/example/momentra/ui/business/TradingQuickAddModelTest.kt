package com.example.momentra.ui.business

import com.google.gson.JsonParser
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class TradingQuickAddModelTest {

    private val momentId = "11111111-1111-4111-8111-111111111111"
    private val partyId = "22222222-2222-4222-8222-222222222222"
    private val prodA = "33333333-3333-4333-8333-333333333333"
    private val prodB = "44444444-4444-4444-8444-444444444444"
    private val uomId = "55555555-5555-4555-8555-555555555555"
    private val locA = "66666666-6666-4666-8666-666666666666"
    private val locB = "77777777-7777-4777-8777-777777777777"
    private val acctCash = "88888888-8888-4888-8888-888888888888"
    private val obl1 = "99999999-9999-4999-8999-999999999999"

    @Test
    fun recordSaleItemizedMultiLineWithTaxExtraAndImmediateSettlement() {
        val draft = BizQuickAddFormDraft(
            salePurchaseMode = BizSalePurchaseMode.ITEMIZED,
            partyId = partyId,
            partyLabel = "Apex Traders",
            lines = listOf(
                BizQuickAddLineDraft(
                    productId = prodA,
                    productLabel = "Basmati Rice 25kg",
                    uomId = uomId,
                    uomLabel = "bag",
                    quantity = "10",
                    unitPrice = "1200",
                    discountAmount = "500",
                ),
                BizQuickAddLineDraft(
                    productId = prodB,
                    productLabel = "Mustard Oil 15L",
                    uomId = uomId,
                    uomLabel = "tin",
                    quantity = "4",
                    unitPrice = "2100",
                ),
            ),
            taxTreatment = BizTaxTreatment.TAX_EXTRA,
            taxAmount = "995.00",
            saleReceiptMode = BizSaleReceiptMode.PARTLY,
            amountReceivedNow = "10000",
            accountId = acctCash,
            accountLabel = "Main Cash",
            notes = "Inv #402",
        )

        val preview = TradingQuickAddEngine.computeDraftPreview(BizQuickAddAction.RECORD_SALE, draft)
        assertFalse(preview.authoritative)
        // Line 1: 10*1200 - 500 = 11500; Line 2: 4*2100 = 8400 => 19900
        assertEquals("19900.00", preview.productSubtotal)
        assertEquals("995.00", preview.taxPreview)
        // TAX_EXTRA adds tax to subtotal => 20895.00
        assertEquals("20895.00", preview.estimatedTotal)

        assertNull(TradingQuickAddEngine.validateDraft("TRADING_DISTRIBUTION", BizQuickAddAction.RECORD_SALE, draft))

        val payload = TradingQuickAddEngine.buildCommandPayload(BizQuickAddAction.RECORD_SALE, momentId, draft)
        assertEquals(partyId, payload["partyId"])
        assertEquals("20895.00", payload["amount"])
        assertEquals("TAX_EXTRA", payload["taxTreatment"])
        assertEquals("995.00", payload["taxAmount"])
        assertEquals("10000.00", payload["amountReceivedNow"])
        assertEquals(acctCash, payload["settlementCompanyAccountId"])
        assertEquals(prodA, payload["productId"])
        val lines = payload["lines"] as List<*>
        assertEquals(2, lines.size)
    }

    @Test
    fun recordPurchaseDirectAcquireRequiresLocationAndBlocksRelStat01Tax() {
        val baseDraft = BizQuickAddFormDraft(
            salePurchaseMode = BizSalePurchaseMode.ITEMIZED,
            purchaseMode = BizPurchaseMode.DIRECT_ACQUIRE,
            partyId = partyId,
            lines = listOf(
                BizQuickAddLineDraft(
                    productId = prodA,
                    productLabel = "Wheat 50kg",
                    uomId = uomId,
                    uomLabel = "bag",
                    quantity = "5",
                    unitPrice = "1500",
                ),
            ),
        )
        // Missing location fails validation
        assertNotNull(TradingQuickAddEngine.validateDraft("TRADING_DISTRIBUTION", BizQuickAddAction.RECORD_PURCHASE, baseDraft))

        // Tax-bearing purchase fails closed until REL-STAT-01 closes
        val taxed = baseDraft.copy(
            locationId = locA,
            taxTreatment = BizTaxTreatment.TAX_EXTRA,
            taxAmount = "375",
        )
        val taxErr = TradingQuickAddEngine.validateDraft("TRADING_DISTRIBUTION", BizQuickAddAction.RECORD_PURCHASE, taxed)
        assertNotNull(taxErr)
        assertTrue(taxErr!!.contains("REL-STAT-01"))

        val valid = baseDraft.copy(locationId = locA, taxTreatment = BizTaxTreatment.NOT_RECORDED)
        assertNull(TradingQuickAddEngine.validateDraft("TRADING_DISTRIBUTION", BizQuickAddAction.RECORD_PURCHASE, valid))
        val payload = TradingQuickAddEngine.buildCommandPayload(BizQuickAddAction.RECORD_PURCHASE, momentId, valid)
        assertEquals("DIRECT_ACQUIRE", payload["mode"])
        assertEquals(locA, payload["locationId"])
        assertEquals("7500.00", payload["amount"])
        assertEquals(prodA, payload["productId"])
        assertEquals(uomId, payload["uomId"])
        assertNull(payload["taxAmount"])
    }

    @Test
    fun gstStrictlyExcludedFromNonCommercialCommands() {
        val nonGstActions = listOf(
            BizQuickAddAction.COLLECT_MONEY,
            BizQuickAddAction.PAY_SOMEONE,
            BizQuickAddAction.RECORD_EXPENSE,
            BizQuickAddAction.RECEIVE_GOODS,
            BizQuickAddAction.ISSUE_STOCK,
            BizQuickAddAction.ADJUST_STOCK,
            BizQuickAddAction.TRANSFER_STOCK,
            BizQuickAddAction.RETURN_GOODS,
        )
        val dirtyDraft = BizQuickAddFormDraft(
            quickAmount = "500",
            taxTreatment = BizTaxTreatment.TAX_EXTRA,
            taxAmount = "90",
            partyId = partyId,
            accountId = acctCash,
            locationId = locA,
            destinationLocationId = locB,
            singleProductId = prodA,
            singleUomId = uomId,
            physicalQuantity = "2",
            orderLineId = obl1,
            sourceMovementId = obl1,
            obligations = listOf(
                BizObligationAllocationDraft(
                    obligationId = obl1,
                    label = "INR 500",
                    outstandingAmount = "500",
                    allocatedAmount = "500",
                ),
            ),
        )
        nonGstActions.forEach { action ->
            assertFalse("GST must be false for $action", BusinessCommandEligibility.showGstFields(action))
            val payload = TradingQuickAddEngine.buildCommandPayload(action, momentId, dirtyDraft)
            assertFalse("taxTreatment leaked into $action", payload.containsKey("taxTreatment"))
            assertFalse("taxAmount leaked into $action", payload.containsKey("taxAmount"))
        }
    }

    @Test
    fun collectMoneyBuildsExplicitAllocationAndOverpayFlag() {
        val draft = BizQuickAddFormDraft(
            quickAmount = "1500",
            paymentMethod = "CASH",
            confirmExcessToAdvance = true,
            obligations = listOf(
                BizObligationAllocationDraft(
                    obligationId = obl1,
                    label = "INR 1000",
                    outstandingAmount = "1000",
                    allocatedAmount = "1000",
                ),
            ),
        )
        assertNull(TradingQuickAddEngine.validateDraft("TRADING_DISTRIBUTION", BizQuickAddAction.COLLECT_MONEY, draft))
        val payload = TradingQuickAddEngine.buildCommandPayload(BizQuickAddAction.COLLECT_MONEY, momentId, draft)
        assertEquals(obl1, payload["obligationId"])
        assertEquals("1500.00", payload["amount"])
        assertEquals("CASH", payload["paymentAccountCode"])
        assertEquals(true, payload["confirmExcessToAdvance"])
    }

    @Test
    fun hubUtilityGatingMatchesBackendContract() {
        assertFalse(BizTradingHubUtilityAction.CHANGE_PLAN.hasLiveBackend)
        assertFalse(BizTradingHubUtilityAction.SHARE_UPDATE.hasLiveBackend)
        assertTrue(BizTradingHubUtilityAction.REVIEW_REQUESTS.hasLiveBackend)
    }

    @Test
    fun parseServerConfirmedExtractsAuthoritativeAmountsAndIds() {
        val raw = """
            {
              "commandId": "cmd-1",
              "status": "SUCCEEDED",
              "result": {
                "obligationId": "obl-1",
                "journalEntryId": "je-1",
                "grossAmount": "20895.00",
                "netAmount": "19900.00",
                "taxAmount": "995.00",
                "amountReceivedNow": "10000.00",
                "postingTemplateCode": "JT_SALE_ACCRUAL",
                "lineCount": 2,
                "lines": [
                  { "orderLineId": "ol-1" },
                  { "orderLineId": "ol-2" }
                ]
              }
            }
        """.trimIndent()
        val parsed = TradingQuickAddEngine.parseServerConfirmed(
            "RecordSale",
            JsonParser.parseString(raw).asJsonObject,
            "INR",
        )
        assertEquals("INR 20895.00", parsed.headlineAmount)
        assertEquals(listOf("ol-1", "ol-2"), parsed.createdOrderLineIds)
        assertTrue(parsed.rows.any { it.first == "Posting template" && it.second == "JT_SALE_ACCRUAL" })
    }
}
