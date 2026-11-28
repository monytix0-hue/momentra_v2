package com.example.momentra.ui.shell.business.restaurant

import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingDocumentDto
import com.example.momentra.data.api.OperatingDocumentKotDto
import com.example.momentra.data.api.OperatingKotHeldLineBody
import com.example.momentra.data.api.OperatingLineBody
import com.example.momentra.ui.shell.business.shared.OperatingCaptureDraft
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class RestaurantFoodCaptureTest {

    @Test
    fun toRestaurantPreservesIdempotencyKey() {
        val key = "draft-key-rst-001"
        val draft = OperatingCaptureDraft(
            eventType = "SALE",
            title = "Table 12",
            amount = "840.00",
            note = null,
            channelName = "In-dining",
            counterpartyName = null,
            paymentStatus = "PAID",
            occurredAt = null,
            idempotencyKey = key,
        )
        val restaurant = draft.toRestaurant()
        assertEquals(key, restaurant.idempotencyKey)
        assertEquals("SALE", restaurant.eventType)
        assertEquals("840.00", restaurant.amount)
    }

    @Test
    fun posInDiningCloudTakeawayDraftsPostRealContractAndNeverMoveStockOnQuickAmount() {
        val inDining = RestaurantCapture.posSaleDraft(
            RestaurantCapture.PosInput(
                lane = "In-dining",
                entryMode = "Quick amount",
                amount = "640.00",
                lines = emptyList(),
                channelName = "Floor",
                paymentState = "Received",
                tableName = "T12",
                covers = "4",
                serviceCharge = "40",
                idempotencyKey = "pos-in",
            ),
        )
        assertEquals("SALE", inDining.eventType)
        assertEquals("640.00", inDining.amount)
        assertEquals("QUICK", inDining.contract?.entryMode)
        assertEquals("T12", inDining.contract?.tableName)
        assertEquals("T12", inDining.contract?.tableNumber)
        assertEquals("4", inDining.contract?.covers)
        assertEquals("40", inDining.contract?.serviceCharge)
        assertEquals("RECEIVED", inDining.contract?.paymentState)
        assertEquals("pos-in", inDining.idempotencyKey)
        assertNull(inDining.lines)

        val cloud = RestaurantCapture.posSaleDraft(
            RestaurantCapture.PosInput(
                lane = "Cloud",
                entryMode = "Itemized",
                amount = null,
                lines = listOf(OperatingLineBody("Biryani", "1", "plate", "320.00")),
                channelName = "Swiggy",
                paymentState = "Pay later",
                counterpartyName = "Walk-in later",
                platformOrderId = "SWG-441",
                idempotencyKey = "pos-cloud",
            ),
        )
        assertEquals("SWG-441", cloud.contract?.platformOrderId)
        assertEquals("ITEMIZED", cloud.contract?.entryMode)
        assertEquals("PAY_LATER", cloud.contract?.paymentState)
        assertTrue(cloud.note!!.contains("Platform settlement is a later Collection"))
        assertEquals(1, cloud.lines?.size)

        val takeaway = RestaurantCapture.posSaleDraft(
            RestaurantCapture.PosInput(
                lane = "Takeaway",
                entryMode = "Quick amount",
                amount = "180.00",
                lines = emptyList(),
                channelName = "Counter",
                paymentState = "Received",
                packaging = "Parcel box",
                idempotencyKey = "pos-take",
            ),
        )
        assertEquals("Parcel box", takeaway.contract?.packaging)
        assertEquals("Takeaway", takeaway.title)
    }

    @Test
    fun posValidationRequiresLaneFieldsAndNamedCustomerOnPayLater() {
        val missingTable = RestaurantCapture.validatePos(
            RestaurantCapture.PosInput(
                lane = "In-dining",
                entryMode = "Quick amount",
                amount = "100",
                lines = emptyList(),
                channelName = "Floor",
                paymentState = "Received",
            ),
        )
        assertEquals("Add the table name.", missingTable["tableName"])

        val missingPlatform = RestaurantCapture.validatePos(
            RestaurantCapture.PosInput(
                lane = "Cloud",
                entryMode = "Quick amount",
                amount = "100",
                lines = emptyList(),
                channelName = "Swiggy",
                paymentState = "Received",
            ),
        )
        assertEquals("Add the platform order id.", missingPlatform["platformOrderId"])

        val credit = RestaurantCapture.validatePos(
            RestaurantCapture.PosInput(
                lane = "Takeaway",
                entryMode = "Quick amount",
                amount = "100",
                lines = emptyList(),
                channelName = "Counter",
                paymentState = "Pay later",
            ),
        )
        assertEquals(RestaurantCapture.FIELD_COUNTERPARTY, credit.keys.single())
    }

    @Test
    fun kotSendFireReprintHelpersStayNonRevenue() {
        val held = listOf(OperatingKotHeldLineBody("Dosa", "2", "plate", held = true))
        val send = RestaurantCapture.kotSendDraft(
            RestaurantCapture.KotSendInput(
                tableName = "T4",
                covers = "2",
                channelName = "In-dining",
                heldLines = held,
                kotId = "KOT-12",
                idempotencyKey = "send-1",
            ),
        )
        assertEquals("ORDER", send.eventType)
        assertEquals("NONE", send.paymentStatus)
        assertNull(send.amount)
        assertEquals("SEND", send.contract?.kotAction)
        assertEquals("KOT-12", send.contract?.kotId)
        assertEquals("T4", send.contract?.tableName)
        assertEquals("PLACED", send.contract?.orderStatus)
        assertEquals(held, send.contract?.heldLines)

        val fire = RestaurantCapture.kotFireDraft(
            RestaurantCapture.KotFireInput(
                parentEventId = "evt-kot",
                kotId = "KOT-12",
                heldLines = held,
                idempotencyKey = "fire-1",
            ),
        )
        assertEquals("UPDATE", fire.eventType)
        assertEquals("NONE", fire.paymentStatus)
        assertNull(fire.amount)
        assertEquals("evt-kot", fire.parentEventId)
        assertEquals("FIRE", fire.contract?.kotAction)
        assertEquals("KOT-12", fire.contract?.kotId)

        val document = OperatingDocumentDto(
            eventId = "evt-kot",
            kind = "KOT",
            documentNumber = "KOT-12",
            reprint = true,
            kot = OperatingDocumentKotDto(kotId = "KOT-12", tableName = "T4", covers = "2", kotAction = "SEND"),
        )
        assertTrue(RestaurantCapture.isValidKotReprint(document, "KOT-12"))
        assertEquals("KOT", RestaurantCapture.reprintKind())
        assertFalse(
            RestaurantCapture.isValidKotReprint(document.copy(reprint = false), "KOT-12"),
        )
    }

    @Test
    fun orderStatusAliasesNormalizeToCanonicalFoodStatuses() {
        assertEquals("PLACED", RestaurantCapture.normalizeOrderStatus("Accepted"))
        assertEquals("PREPARING", RestaurantCapture.normalizeOrderStatus("Preparing"))
        assertEquals("READY", RestaurantCapture.normalizeOrderStatus("Ready"))
        assertEquals("COMPLETED", RestaurantCapture.normalizeOrderStatus("Fulfilled"))
        assertEquals("COMPLETED", RestaurantCapture.normalizeOrderStatus("Served"))
        assertEquals("CANCELLED", RestaurantCapture.normalizeOrderStatus("Cancelled"))
        assertEquals("CANCELLED", RestaurantCapture.normalizeOrderStatus("Canceled"))
        assertEquals("CONFIRMED", RestaurantCapture.normalizeOrderStatus("Confirmed"))
        assertNull(RestaurantCapture.normalizeOrderStatus("Mystery"))
        assertTrue(RestaurantCapture.isPurchaseOrder("PURCHASE_ORDER", null))
        assertFalse(RestaurantCapture.isPurchaseOrder("ORDER", "Sales order"))
    }

    @Test
    fun spiceRouteViewAllTitlesCoverAllEighteenWidgetsAndHideP06WhenGstOff() {
        val expected = mapOf(
            "P01" to "Target & Budget",
            "P02" to "Finance",
            "P03" to "Payment Readiness",
            "P04" to "Needs Attention",
            "P05" to "Activity",
            "P06" to "GST Position",
            "M01" to "My Restaurant",
            "M02" to "People",
            "M03" to "Business Network",
            "M04" to "Open Commitments",
            "L01" to "Current Service",
            "L02" to "Sales & Orders",
            "L03" to "Money Moving",
            "L04" to "Operations / Stock",
            "ME01" to "Monthly Memory",
            "ME02" to "Money Memory",
            "ME03" to "People & Activity",
            "ME04" to "Patterns & Decisions",
        )
        assertEquals(18, RestaurantCapture.ALL_WIDGET_IDS.size)
        expected.forEach { (id, title) ->
            assertEquals(title, RestaurantCapture.title(id))
        }
        assertEquals("Current Service", RestaurantCapture.title("L1"))
        assertEquals("Sales & Orders", RestaurantCapture.title("L2"))
        assertEquals("People & Activity", RestaurantCapture.title("fulfilment"))
        assertEquals("Patterns & Decisions", RestaurantCapture.title("ME4"))
        assertFalse(RestaurantCapture.title("L01") == "Current Business")
        assertFalse(RestaurantCapture.title("L02") == "Buyers & Channels")
        assertFalse(RestaurantCapture.title("L04") == "People & Activity")
        assertFalse(RestaurantCapture.title("ME03") == "Fulfilment Memory")
        assertTrue(RestaurantCapture.isHiddenGst("P06", "NO"))
        assertFalse(RestaurantCapture.isHiddenGst("P06", "YES"))
        assertEquals(17, RestaurantCapture.visibleWidgetIds("NO").size)
        assertEquals(18, RestaurantCapture.visibleWidgetIds("YES").size)
        assertFalse(RestaurantCapture.visibleWidgetIds("NO").contains("P06"))
    }

    @Test
    fun kotTicketHelpersReadRealActivityIds() {
        val row = OperatingActivityDto(
            id = "evt-1",
            eventType = "ORDER",
            title = "KOT Table T4",
            kotId = "KOT-12",
            tableName = "T4",
        )
        assertTrue(RestaurantCapture.isKotTicket(row))
        assertEquals("KOT-12", RestaurantCapture.kotTicketId(row))
        assertFalse(
            RestaurantCapture.isKotTicket(
                OperatingActivityDto(id = "evt-sale", eventType = "SALE", title = "Bill"),
            ),
        )
        assertNotNull(RestaurantCapture.fieldForServerMessage("A named customer is required"))
    }
}
