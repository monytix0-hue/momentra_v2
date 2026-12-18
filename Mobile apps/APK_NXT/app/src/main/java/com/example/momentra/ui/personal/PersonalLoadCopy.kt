package com.example.momentra.ui.personal

fun personalUserFacingError(raw: String?): String? {
    val text = raw?.trim().orEmpty()
    if (text.isEmpty()) return null
    val subject = text.substringBefore(' ').replaceFirstChar { it.uppercase() }
    return if (text.contains("offline", ignoreCase = true)) {
        "You're offline. $subject could not load."
    } else {
        "$subject could not load."
    }
}

fun personalFriendlyHttpError(raw: String?): String? {
    val text = raw?.trim().orEmpty()
    if (text.isEmpty()) return null
    return if (Regex("""^\S+ HTTP \d+$""").matches(text) || text.endsWith(" offline")) {
        personalUserFacingError(text)
    } else {
        text
    }
}

fun personalUnavailableMoney(label: String?): String {
    val value = label?.trim().orEmpty()
    return if (value.isEmpty() || value.equals("Unavailable", ignoreCase = true)) "—" else value
}
