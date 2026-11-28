package com.example.momentra.data.api

/**
 * Maps HTTP/API failures to machine-readable codes.
 * Do not parse English error strings for control flow.
 */
sealed class ApiResultException(
    message: String,
    cause: Throwable? = null,
) : Exception(message, cause) {
    class Unauthenticated(message: String = "UNAUTHENTICATED") : ApiResultException(message)
    class Forbidden(
        val code: String = "GOVERNANCE_DENIED",
        message: String = "FORBIDDEN",
        /** Server `details.reason` — e.g. `CLIENT_ONLY` for Marketing v5.1 AT-11 on Own campaigns. */
        val reason: String? = null,
        /** Server `details.fieldErrors` sent with some 403s (Own masters client-party rejection). */
        val fieldErrors: Map<String, String> = emptyMap(),
    ) : ApiResultException(message)
    class NotFound(message: String = "NOT_FOUND") : ApiResultException(message)
    class Conflict(
        val code: String,
        message: String,
        /** Server `details.reason` — e.g. `ORDER_HAS_DEPENDENTS` on a Manufacturing order cancel. */
        val reason: String? = null,
        /** Server `details.fieldErrors` (e.g. `orderStatus`) sent with some 409s. */
        val fieldErrors: Map<String, String> = emptyMap(),
    ) : ApiResultException(message)
    class Validation(
        val code: String = "VALIDATION_FAILED",
        message: String,
        /** Server `details.fieldErrors` (`{ field: message }`); empty for older responses. */
        val fieldErrors: Map<String, String> = emptyMap(),
    ) : ApiResultException(message)
    class RateLimited(message: String = "RATE_LIMITED") : ApiResultException(message)
    class Server(message: String = "INFRASTRUCTURE_UNAVAILABLE") : ApiResultException(message)
    class Network(message: String = "NETWORK_UNAVAILABLE", cause: Throwable? = null) : ApiResultException(message, cause)
}

fun mapHttpFailure(
    code: Int,
    errorCode: String?,
    message: String?,
    fieldErrors: Map<String, String> = emptyMap(),
    reason: String? = null,
): ApiResultException =
    when (code) {
        401 -> ApiResultException.Unauthenticated(errorCode ?: "UNAUTHORIZED")
        403 -> ApiResultException.Forbidden(errorCode ?: "GOVERNANCE_DENIED", message ?: "FORBIDDEN", reason, fieldErrors)
        404 -> ApiResultException.NotFound(errorCode ?: "RESOURCE_NOT_FOUND")
        409 -> ApiResultException.Conflict(errorCode ?: "CONFLICT", message ?: "Conflict", reason, fieldErrors)
        422, 400 -> ApiResultException.Validation(
            errorCode ?: "VALIDATION_FAILED",
            humanizeApiMessage(message ?: "Validation failed"),
            fieldErrors,
        )
        429 -> ApiResultException.RateLimited(errorCode ?: "RATE_LIMITED")
        in 500..599 -> ApiResultException.Server(errorCode ?: "INFRASTRUCTURE_UNAVAILABLE")
        else -> ApiResultException.Server(message ?: "Unexpected status $code")
    }

/** Pull `"fieldErrors": { "key": "message" }` out of an error body (string values only). */
fun parseFieldErrors(body: String?): Map<String, String> {
    val text = body.orEmpty()
    val block = Regex("\"fieldErrors\"\\s*:\\s*\\{([^}]*)\\}").find(text)?.groupValues?.getOrNull(1) ?: return emptyMap()
    return Regex("\"([^\"]+)\"\\s*:\\s*\"((?:[^\"\\\\]|\\\\.)*)\"").findAll(block)
        .associate { it.groupValues[1] to it.groupValues[2] }
}

/** Pull `"details": { "reason": "CLIENT_ONLY" }` (any `"reason"` string) out of an error body. */
fun parseErrorReason(body: String?): String? =
    Regex("\"reason\"\\s*:\\s*\"([^\"]+)\"").find(body.orEmpty())?.groupValues?.getOrNull(1)



/** Unescape a JSON string value (`\"`, `\\`, `\n`). */
fun unescapeJsonString(value: String): String =
    value.replace("\\\"", "\"").replace("\\n", "\n").replace("\\t", "\t").replace("\\\\", "\\")

/** Top-level or `{error:{message}}` message, unescaped. */
fun parseErrorMessage(body: String?): String? {
    val text = body?.trim().orEmpty()
    if (text.isEmpty()) return null
    return Regex("\"message\"\\s*:\\s*\"((?:[^\"\\\\]|\\\\.)*)\"")
        .find(text)
        ?.groupValues
        ?.getOrNull(1)
        ?.let(::unescapeJsonString)
}

/**
 * Turns a raw Zod issues JSON array into a short sentence.
 * Ordinary (non-JSON) messages stay as-is.
 */
fun humanizeApiMessage(raw: String): String {
    val keys = unrecognizedKeysFromMessage(raw)
    if (keys.size == 1) return "This form sent a field the server doesn't accept: ${keys[0]}."
    if (keys.size > 1) return "This form sent fields the server doesn't accept: ${keys.joinToString(", ")}."
    val trimmed = raw.trim()
    if (!trimmed.startsWith("[")) return raw
    val messages = Regex("\"message\"\\s*:\\s*\"((?:[^\"\\\\]|\\\\.)*)\"")
        .findAll(trimmed)
        .map { unescapeJsonString(it.groupValues[1]).trim() }
        .filter { it.isNotEmpty() }
        .toList()
    return if (messages.isEmpty()) raw else messages.joinToString(" ")
}

/** Keys flagged as `unrecognized_keys` in a raw Zod `error.message`. */
fun unrecognizedKeysFromMessage(raw: String): List<String> {
    val trimmed = raw.trim()
    if (!trimmed.startsWith("[") || !trimmed.contains("unrecognized_keys")) return emptyList()
    return Regex("\"keys\"\\s*:\\s*\\[([^]]*)]")
        .findAll(trimmed)
        .flatMap { block ->
            Regex("\"((?:[^\"\\\\]|\\\\.)*)\"").findAll(block.groupValues[1]).map { it.groupValues[1] }
        }
        .toList()
}
