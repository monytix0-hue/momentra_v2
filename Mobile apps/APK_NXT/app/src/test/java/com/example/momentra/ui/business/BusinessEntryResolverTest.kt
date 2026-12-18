package com.example.momentra.ui.business

import com.example.momentra.data.api.BizCompanySummaryDto
import com.example.momentra.data.api.BizMomentDto
import com.example.momentra.data.repository.BusinessApiError
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class BusinessEntryResolverTest {
    @Test
    fun loading_beats_emptyCompany() {
        val snap = BusinessEntryResolver.resolve(
            loading = true,
            offline = false,
            sessionExpired = false,
            runtimeInactive = false,
            error = null,
            companies = emptyList(),
            selectedCompanyId = null,
            moments = emptyList(),
            generation = 1L,
        )
        assertEquals(BusinessEntryKind.Loading, snap.kind)
    }

    @Test
    fun apiFailure_isNotEmptyCompany() {
        val snap = BusinessEntryResolver.resolve(
            loading = false,
            offline = false,
            sessionExpired = false,
            runtimeInactive = false,
            error = BusinessApiError.Failed("gateway timeout"),
            companies = emptyList(),
            selectedCompanyId = null,
            moments = emptyList(),
            generation = 2L,
        )
        assertEquals(BusinessEntryKind.RecoverableError, snap.kind)
    }

    @Test
    fun unauthorized_isNotEmptyCompany() {
        val snap = BusinessEntryResolver.resolve(
            loading = false,
            offline = false,
            sessionExpired = false,
            runtimeInactive = false,
            error = BusinessApiError.Unauthorized("denied"),
            companies = emptyList(),
            selectedCompanyId = null,
            moments = emptyList(),
            generation = 3L,
        )
        assertEquals(BusinessEntryKind.Unauthorized, snap.kind)
    }

    @Test
    fun runtimeInactive_surfacesUnavailable() {
        val snap = BusinessEntryResolver.resolve(
            loading = false,
            offline = false,
            sessionExpired = false,
            runtimeInactive = true,
            error = null,
            companies = emptyList(),
            selectedCompanyId = null,
            moments = emptyList(),
            generation = 4L,
        )
        assertEquals(BusinessEntryKind.RuntimeUnavailable, snap.kind)
    }

    @Test
    fun noCompany_whenListEmptyAndRuntimeOn() {
        val snap = BusinessEntryResolver.resolve(
            loading = false,
            offline = false,
            sessionExpired = false,
            runtimeInactive = false,
            error = null,
            companies = emptyList(),
            selectedCompanyId = null,
            moments = emptyList(),
            generation = 5L,
        )
        assertEquals(BusinessEntryKind.NoCompany, snap.kind)
    }

    @Test
    fun singleCompany_noMoments() {
        val company = BizCompanySummaryDto(companyId = "c1", displayName = "Acme", status = "ACTIVE")
        val snap = BusinessEntryResolver.resolve(
            loading = false,
            offline = false,
            sessionExpired = false,
            runtimeInactive = false,
            error = null,
            companies = listOf(company),
            selectedCompanyId = "c1",
            moments = emptyList(),
            generation = 6L,
        )
        assertEquals(BusinessEntryKind.SingleCompanyNoMoments, snap.kind)
        assertEquals("c1", snap.selected?.companyId)
    }

    @Test
    fun multiCompany_requiresSelection() {
        val companies = listOf(
            BizCompanySummaryDto(companyId = "c1", displayName = "A"),
            BizCompanySummaryDto(companyId = "c2", displayName = "B"),
        )
        val snap = BusinessEntryResolver.resolve(
            loading = false,
            offline = false,
            sessionExpired = false,
            runtimeInactive = false,
            error = null,
            companies = companies,
            selectedCompanyId = null,
            moments = emptyList(),
            generation = 7L,
        )
        assertEquals(BusinessEntryKind.MultiCompanyNoSelection, snap.kind)
        assertNull(snap.selected)
    }

    @Test
    fun archivedMoments_doNotCountAsActive() {
        val company = BizCompanySummaryDto(companyId = "c1", displayName = "Acme")
        val snap = BusinessEntryResolver.resolve(
            loading = false,
            offline = false,
            sessionExpired = false,
            runtimeInactive = false,
            error = null,
            companies = listOf(company),
            selectedCompanyId = "c1",
            moments = listOf(
                BizMomentDto(momentId = "m1", lifecycleStatus = "ARCHIVED", displayName = "Old"),
            ),
            generation = 8L,
        )
        assertEquals(BusinessEntryKind.SingleCompanyNoMoments, snap.kind)
    }

    @Test
    fun activeMoments_selectWithMoments() {
        val company = BizCompanySummaryDto(companyId = "c1", displayName = "Acme")
        val snap = BusinessEntryResolver.resolve(
            loading = false,
            offline = false,
            sessionExpired = false,
            runtimeInactive = false,
            error = null,
            companies = listOf(company),
            selectedCompanyId = "c1",
            moments = listOf(
                BizMomentDto(momentId = "m1", lifecycleStatus = "ACTIVE", displayName = "Shop"),
            ),
            generation = 9L,
        )
        assertEquals(BusinessEntryKind.SingleCompanyWithMoments, snap.kind)
    }
}
