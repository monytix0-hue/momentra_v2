package com.example.momentra.business

import com.example.momentra.ui.business.BizMomentTypeId
import com.example.momentra.ui.business.BusinessMomentCatalog
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class BusinessMomentCatalogTest {
    @Test
    fun fiveCanonicalTypes_present() {
        val codes = BusinessMomentCatalog.types.map { it.type.apiCode }.toSet()
        assertEquals(
            setOf(
                "TRADING_DISTRIBUTION",
                "RETAIL_STORE",
                "MANUFACTURING",
                "CLIENT_CAMPAIGN",
                "OWN_BUSINESS_CAMPAIGN",
            ),
            codes,
        )
    }

    @Test
    fun marketingTypes_areDistinct() {
        val client = BusinessMomentCatalog.byApiCode("CLIENT_CAMPAIGN")
        val own = BusinessMomentCatalog.byApiCode("OWN_BUSINESS_CAMPAIGN")
        assertNotNull(client)
        assertNotNull(own)
        assertTrue(client!!.stages.any { it.id == "client" })
        assertTrue(client.stages.any { it.id == "commercial" })
        assertTrue(client.stages.any { it.id == "audience" })
        assertTrue(client.stages.any { it.id == "schedule" })
        assertTrue(client.stages.any { it.id == "approvals" })
        assertTrue(own!!.stages.any { it.id == "brand" })
        assertTrue(own.stages.any { it.id == "audience" })
        assertTrue(own.stages.any { it.id == "approvals" })
        assertFalse(own.stages.any { it.id == "client" })
        assertFalse(own.stages.any { it.id == "commercial" })
        assertEquals("review", client.stages.last().id)
        assertEquals("review", own.stages.last().id)
    }

    @Test
    fun trading_hasCapabilityAndReviewStages() {
        val trading = BusinessMomentCatalog.byApiCode(BizMomentTypeId.TRADING_DISTRIBUTION.apiCode)!!
        assertTrue(trading.stages.any { it.id == "capabilities" })
        assertTrue(trading.stages.last().id == "review")
        assertTrue(trading.capabilityChoices.size >= 2)
    }

    @Test
    fun manufacturing_isUnifiedNotSplitStdMto() {
        val mfg = BusinessMomentCatalog.byApiCode("MANUFACTURING")!!
        assertEquals(1, BusinessMomentCatalog.types.count { it.type == BizMomentTypeId.MANUFACTURING })
        assertTrue(mfg.capabilityChoices.any { it.first == "STANDARD_PRODUCTION" })
        assertTrue(mfg.capabilityChoices.any { it.first == "MTO" })
    }
}
