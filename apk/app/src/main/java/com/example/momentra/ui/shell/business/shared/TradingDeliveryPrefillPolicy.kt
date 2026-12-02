package com.example.momentra.ui.shell.business.shared

import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingLineBody
import java.math.BigDecimal
import java.math.RoundingMode

/** Per-line remaining for Trading capture (shipment / sale / purchase) — iOS parity. */
object TradingDeliveryPrefillPolicy {
    /** Child rows that consume commitment lines for outward goods moves. */
    val shipmentConsumingTypes: Set<String> = setOf("SHIPMENT", "DELIVERY")
    /** Child rows that consume commitment lines for a Record Sale. */
    val saleConsumingTypes: Set<String> = setOf("SALE")
    /** Child rows that consume commitment lines for a Record Purchase. */
    val purchaseConsumingTypes: Set<String> = setOf("PURCHASE", "VENDOR")

    fun consumingTypes(forCaptureMode: String): Set<String> =
        when (forCaptureMode.trim().uppercase()) {
            "SALE" -> saleConsumingTypes
            "PURCHASE" -> purchaseConsumingTypes
            "SHIPMENT", "DELIVERY" -> shipmentConsumingTypes
            else -> emptySet()
        }

    fun consumedQtyByItem(
        parentId: String,
        activity: List<OperatingActivityDto>,
        consumingEventTypes: Set<String>,
    ): Map<String, BigDecimal> {
        val map = mutableMapOf<String, BigDecimal>()
        val types = consumingEventTypes.map { it.uppercase() }.toSet()
        for (row in activity) {
            if (row.parentEventId != parentId) continue
            val type = row.eventType.uppercase()
            if (type !in types) continue
            if (row.status.equals("CANCELLED", ignoreCase = true)) continue
            val lines = row.lines.orEmpty()
            if (lines.isNotEmpty()) {
                for (line in lines) {
                    val key = line.itemName.trim().lowercase()
                    if (key.isEmpty()) continue
                    val qty = line.quantity?.toBigDecimalOrNull() ?: continue
                    map[key] = (map[key] ?: BigDecimal.ZERO).add(qty)
                }
            } else {
                val key = row.title.trim().lowercase()
                if (key.isEmpty()) continue
                val qty = row.quantity?.toBigDecimalOrNull() ?: continue
                map[key] = (map[key] ?: BigDecimal.ZERO).add(qty)
            }
        }
        return map
    }

    /** Backward-compatible alias used by SHIPMENT capture. */
    fun deliveredQtyByItem(parentId: String, activity: List<OperatingActivityDto>): Map<String, BigDecimal> =
        consumedQtyByItem(parentId, activity, shipmentConsumingTypes)

    fun remainingLines(
        parent: OperatingActivityDto,
        activity: List<OperatingActivityDto>,
        consumingEventTypes: Set<String> = shipmentConsumingTypes,
    ): List<OperatingLineBody> {
        val parentLines = parent.lines.orEmpty()
        if (parentLines.isEmpty()) return emptyList()
        val consumed = consumedQtyByItem(parent.id, activity, consumingEventTypes)
        return parentLines.mapNotNull { line ->
            val key = line.itemName.trim().lowercase()
            val ordered = line.quantity?.toBigDecimalOrNull() ?: return@mapNotNull null
            val moved = consumed[key] ?: BigDecimal.ZERO
            val rem = ordered.subtract(moved).max(BigDecimal.ZERO)
            if (rem <= BigDecimal.ZERO) return@mapNotNull null
            OperatingLineBody(
                itemName = line.itemName,
                quantity = rem.stripTrailingZeros().toPlainString(),
                unit = line.unit,
                unitPrice = line.unitPrice,
                masterId = line.masterId,
            )
        }
    }

    fun sumLineQty(lines: List<OperatingLineBody>): String {
        var sum = BigDecimal.ZERO
        for (line in lines) {
            val qty = line.quantity?.toBigDecimalOrNull() ?: continue
            sum = sum.add(qty)
        }
        if (sum <= BigDecimal.ZERO) return ""
        return sum.setScale(4, RoundingMode.HALF_UP).stripTrailingZeros().toPlainString()
    }
}
