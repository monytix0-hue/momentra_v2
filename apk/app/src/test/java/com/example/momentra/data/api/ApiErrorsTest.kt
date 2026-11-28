package com.example.momentra.data.api

import org.junit.Assert.assertTrue
import org.junit.Test

class ApiErrorsTest {
    @Test
    fun maps401ToUnauthenticated() {
        val e = mapHttpFailure(401, "UNAUTHORIZED", null)
        assertTrue(e is ApiResultException.Unauthenticated)
    }

    @Test
    fun maps403ToForbiddenNotLogout() {
        val e = mapHttpFailure(403, "GOVERNANCE_DENIED", "denied")
        assertTrue(e is ApiResultException.Forbidden)
    }

    @Test
    fun maps404NotFound() {
        assertTrue(mapHttpFailure(404, null, null) is ApiResultException.NotFound)
    }

    @Test
    fun maps409Conflict() {
        assertTrue(mapHttpFailure(409, "VERSION_CONFLICT", "x") is ApiResultException.Conflict)
    }

    @Test
    fun maps422Validation() {
        assertTrue(mapHttpFailure(422, "VALIDATION_FAILED", "bad") is ApiResultException.Validation)
    }

    @Test
    fun maps429RateLimited() {
        assertTrue(mapHttpFailure(429, null, null) is ApiResultException.RateLimited)
    }

    @Test
    fun maps5xxServer() {
        assertTrue(mapHttpFailure(503, "INFRASTRUCTURE_UNAVAILABLE", null) is ApiResultException.Server)
    }

    @Test
    fun maps403ClientOnlyReasonAndFieldErrors() {
        val body = """{"error":{"code":"GOVERNANCE_DENIED","details":{"reason":"CLIENT_ONLY","fieldErrors":{"partyType":"No clients on Own"}}}}"""
        val e = mapHttpFailure(403, "GOVERNANCE_DENIED", "denied", parseFieldErrors(body), parseErrorReason(body))
        assertTrue(e is ApiResultException.Forbidden)
        e as ApiResultException.Forbidden
        org.junit.Assert.assertEquals("CLIENT_ONLY", e.reason)
        org.junit.Assert.assertEquals("No clients on Own", e.fieldErrors["partyType"])
        org.junit.Assert.assertNull(parseErrorReason("{}"))
    }

    @Test
    fun humanizesRawZodUnrecognizedStatus() {
        val raw = """[{"code":"unrecognized_keys","keys":["status"],"path":[],"message":"Unrecognized key: status"}]"""
        org.junit.Assert.assertEquals(listOf("status"), unrecognizedKeysFromMessage(raw))
        org.junit.Assert.assertEquals(
            "This form sent a field the server doesn't accept: status.",
            humanizeApiMessage(raw),
        )
        val wire = "{\"code\":\"VALIDATION_FAILED\",\"message\":\"" + raw.replace("\"", "\\\"") + "\"}"
        org.junit.Assert.assertEquals(raw, parseErrorMessage(wire))
        val e = mapHttpFailure(400, "VALIDATION_FAILED", parseErrorMessage(wire))
        org.junit.Assert.assertEquals(
            "This form sent a field the server doesn't accept: status.",
            e.message,
        )
    }

    @Test
    fun leavesOrdinaryValidationMessageAlone() {
        org.junit.Assert.assertEquals(
            "expectedVersion is required.",
            humanizeApiMessage("expectedVersion is required."),
        )
    }
}
