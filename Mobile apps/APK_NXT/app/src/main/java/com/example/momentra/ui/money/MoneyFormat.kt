package com.example.momentra.ui.money

import java.text.DecimalFormat
import java.text.DecimalFormatSymbols
import java.util.Locale

fun moneyNumber(raw: String?): Double {
    val cleaned = raw.orEmpty().replace(Regex("[^0-9.\\-]"), "")
    if (cleaned.isBlank() || cleaned == "-" || cleaned == "." || cleaned == "-.") return 0.0
    return cleaned.toDoubleOrNull() ?: 0.0
}

fun formatGroupedAmount(amount: Double): String {
    val abs = kotlin.math.abs(amount)
    val symbols = DecimalFormatSymbols(Locale.US).apply { groupingSeparator = ',' }
    val pattern = if (abs % 1.0 == 0.0) "#,##0" else "#,##0.##"
    val body = DecimalFormat(pattern, symbols).format(abs)
    return if (amount < 0) "-$body" else body
}

fun formatGroupedAmount(raw: String?): String {
    if (raw.isNullOrBlank() || raw == "—" || raw == "Hidden" || raw == "••••") return raw?.ifBlank { "—" } ?: "—"
    return formatGroupedAmount(moneyNumber(raw))
}
