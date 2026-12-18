package com.example.momentra.data.repository

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test

class BusinessErrorHumanizeTest {
    @Test
    fun stripsExpressHtml404() {
        val raw = """
            <!DOCTYPE html>
            <html lang="en">
            <head><title>Error</title></head>
            <body><pre>Cannot GET /v1/biz/foundation</pre></body>
            </html>
        """.trimIndent()
        val msg = humanizeBizErrorBody(raw, fallback = "fallback", code = 404)
        assertEquals("Business workspace API is not available on this server yet (HTTP 404).", msg)
        assertFalse(msg.contains("<html", ignoreCase = true))
    }

    @Test
    fun prefersJsonMessage() {
        val msg = humanizeBizErrorBody(
            """{"message":"Business runtime inactive","code":"BIZ_RUNTIME"}""",
            fallback = "fallback",
            code = 501,
        )
        assertEquals("Business runtime inactive", msg)
    }
}
