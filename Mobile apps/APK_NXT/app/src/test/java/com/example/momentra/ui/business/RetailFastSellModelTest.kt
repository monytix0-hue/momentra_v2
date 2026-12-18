package com.example.momentra.ui.business

import com.example.momentra.data.api.BizProductDto
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.math.BigDecimal

class RetailFastSellModelTest {

    private val prodA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
    private val prodB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
    private val partyId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"
    private val acctCash = "dddddddd-dddd-4ddd-8ddd-dddddddddddd"
    private val uomId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee"

    private fun product(
        id: String,
        name: String,
        price: String? = "100.00",
        sku: String = "SKU-$id",
    ): BizProductDto = BizProductDto(
        productId = id,
        displayName = name,
        skuCode = sku,
        baseUomId = uomId,
        attributes = price?.let { mapOf("listPrice" to it) },
    )

    @Test
    fun basketUpsertAndTotal() {
        var basket = emptyMap<String, RetailBasketLine>()
        basket = RetailFastSellEngine.upsertLine(
            basket = basket,
            product = product(prodA, "Tea"),
            unitPrice = BigDecimal("25.50"),
            deltaQty = BigDecimal.ONE,
            uomLabel = "pcs",
        )
        basket = RetailFastSellEngine.upsertLine(
            basket = basket,
            product = product(prodA, "Tea"),
            unitPrice = BigDecimal("25.50"),
            deltaQty = BigDecimal.ONE,
            uomLabel = "pcs",
        )
        basket = RetailFastSellEngine.upsertLine(
            basket = basket,
            product = product(prodB, "Sugar"),
            unitPrice = BigDecimal("40.00"),
            deltaQty = BigDecimal("2"),
            uomLabel = "kg",
        )
        assertEquals(2, basket.size)
        assertEquals(BigDecimal("2"), basket[prodA]?.quantity)
        assertEquals("131.00", RetailFastSellEngine.basketTotal(basket).toPlainString())
    }

    @Test
    fun validateCheckoutRequiresAccountForPaidNow() {
        val basket = RetailFastSellEngine.upsertLine(
            basket = emptyMap(),
            product = product(prodA, "Tea"),
            unitPrice = BigDecimal("50"),
        )
        val err = RetailFastSellEngine.validateCheckout(
            basket = basket,
            partyId = partyId,
            tender = RetailTenderMode.FULL,
            amountReceived = null,
            accountId = null,
            walkInAllowed = true,
        )
        assertEquals("Select the till or bank account receiving payment.", err)
    }

    @Test
    fun validateCheckoutRequiresCustomerForPayLater() {
        val basket = RetailFastSellEngine.upsertLine(
            basket = emptyMap(),
            product = product(prodA, "Tea"),
            unitPrice = BigDecimal("50"),
        )
        val err = RetailFastSellEngine.validateCheckout(
            basket = basket,
            partyId = null,
            tender = RetailTenderMode.LATER,
            amountReceived = null,
            accountId = null,
            walkInAllowed = true,
        )
        assertEquals("Select a customer for credit or unpaid sales.", err)
    }

    @Test
    fun amountOnlySaleDoesNotInventLines() {
        // Quick Sale path uses TradingQuickAddEngine with QUICK_AMOUNT — Fast Sell always posts lines.
        // Guard: empty basket must fail closed.
        assertNotNull(
            RetailFastSellEngine.validateCheckout(
                basket = emptyMap(),
                partyId = partyId,
                tender = RetailTenderMode.FULL,
                amountReceived = null,
                accountId = acctCash,
                walkInAllowed = true,
            ),
        )
    }

    @Test
    fun buildRecordSalePayloadFullTender() {
        var basket = RetailFastSellEngine.upsertLine(
            basket = emptyMap(),
            product = product(prodA, "Tea", "12.50"),
            unitPrice = BigDecimal("12.50"),
            deltaQty = BigDecimal("3"),
        )
        basket = RetailFastSellEngine.upsertLine(
            basket = basket,
            product = product(prodB, "Sugar", "20"),
            unitPrice = BigDecimal("20.00"),
        )
        assertNull(
            RetailFastSellEngine.validateCheckout(
                basket = basket,
                partyId = partyId,
                tender = RetailTenderMode.FULL,
                amountReceived = null,
                accountId = acctCash,
                walkInAllowed = false,
            ),
        )
        val payload = RetailFastSellEngine.buildRecordSalePayload(
            basket = basket,
            partyId = partyId,
            currencyCode = "INR",
            tender = RetailTenderMode.FULL,
            amountReceived = null,
            accountId = acctCash,
        )
        assertEquals(partyId, payload["partyId"])
        assertEquals("57.50", payload["amount"])
        assertEquals("57.50", payload["amountReceivedNow"])
        assertEquals(acctCash, payload["settlementCompanyAccountId"])
        val lines = payload["lines"] as List<*>
        assertEquals(2, lines.size)
        assertTrue(payload.containsKey("productId"))
    }

    @Test
    fun productUnitPriceReadsListPrice() {
        val p = product(prodA, "Tea", "99.10")
        assertEquals("99.10", RetailFastSellEngine.productUnitPrice(p)?.toPlainString())
        assertNull(RetailFastSellEngine.productUnitPrice(product(prodB, "No price", price = null)))
    }

    @Test
    fun handoverPostsPhysicalHandoverFieldsWithoutOrderLine() {
        val locId = "ffffffff-ffff-4fff-8fff-ffffffffffff"
        val note = RetailFastSellEngine.handoverNote(handedOver = true, locationId = locId)
        assertNotNull(note)
        assertTrue(note!!.contains("Handed over now"))
        val deferred = RetailFastSellEngine.handoverNote(handedOver = false, locationId = null)
        assertTrue(deferred!!.contains("stock unchanged", ignoreCase = true))
        val basket = RetailFastSellEngine.upsertLine(
            basket = emptyMap(),
            product = product(prodA, "Tea"),
            unitPrice = BigDecimal("10"),
        )
        val payload = RetailFastSellEngine.buildRecordSalePayload(
            basket = basket,
            partyId = partyId,
            currencyCode = "INR",
            tender = RetailTenderMode.FULL,
            amountReceived = null,
            accountId = acctCash,
            handedOver = true,
            locationId = locId,
        )
        assertEquals(true, payload["physicalHandover"])
        assertEquals(locId, payload["locationId"])
        assertTrue(!payload.containsKey("orderLineId"))
        val deferredPayload = RetailFastSellEngine.buildRecordSalePayload(
            basket = basket,
            partyId = partyId,
            currencyCode = "INR",
            tender = RetailTenderMode.FULL,
            amountReceived = null,
            accountId = acctCash,
            handedOver = false,
            locationId = locId,
        )
        assertEquals(false, deferredPayload["physicalHandover"])
        assertTrue(!deferredPayload.containsKey("locationId"))
    }
}
