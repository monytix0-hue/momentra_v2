package com.example.momentra.ui.shell.business.shared

import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingLineBody
import java.math.BigDecimal
import java.math.RoundingMode

/** Per-line delivery remaining for Trading / Distribution SHIPMENT capture (R10). */
object TradingDeliveryPrefillPolicy {
    fun deliveredQtyByItem(parentId: String, activity: List<OperatingActivityDto>): Map<String, BigDecimal> {
        val map = mutableMapOf<String, BigDecimal>()
        for (row in activity) {
            if (row.parentEventId != parentId) continue
            val type = row.eventType.uppercase()
            if (type !in setOf("SHIPMENT", "DELIVERY")) continue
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

    fun remainingLines(parent: OperatingActivityDto, activity: List<OperatingActivityDto>): List<OperatingLineBody> {
        val parentLines = parent.lines.orEmpty()
        if (parentLines.isEmpty()) return emptyList()
        val delivered = deliveredQtyByItem(parent.id, activity)
        return parentLines.mapNotNull { line ->
            val key = line.itemName.trim().lowercase()
            val ordered = line.quantity?.toBigDecimalOrNull() ?: return@mapNotNull null
            val moved = delivered[key] ?: BigDecimal.ZERO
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