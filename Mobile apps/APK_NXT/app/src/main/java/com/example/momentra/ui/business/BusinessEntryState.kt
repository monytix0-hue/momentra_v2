package com.example.momentra.ui.business

import com.example.momentra.data.api.BizCompanySummaryDto
import com.example.momentra.data.api.BizMomentDto
import com.example.momentra.data.repository.BusinessApiError

/**
 * Authoritative Business entry-state resolver (NXT-B01).
 * Distinguishes API/auth failures from true empty-company UX.
 */
enum class BusinessEntryKind {
    Loading,
    Offline,
    SessionExpired,
    RuntimeUnavailable,
    RecoverableError,
    Unauthorized,
    NoCompany,
    PendingInvitationHint,
    SingleCompanyNoMoments,
    SingleCompanyWithMoments,
    MultiCompanyNoSelection,
    MultiCompanySelectedNoMoments,
    MultiCompanySelectedWithMoments,
    CompanySuspended,
    CompanyArchivedUnavailable,
}

data class BusinessWorkspaceSnapshot(
    val kind: BusinessEntryKind,
    val companies: List<BizCompanySummaryDto> = emptyList(),
    val selected: BizCompanySummaryDto? = null,
    val moments: List<BizMomentDto> = emptyList(),
    val message: String? = null,
    val generation: Long = 0L,
)

object BusinessEntryResolver {
    fun resolve(
        loading: Boolean,
        offline: Boolean,
        sessionExpired: Boolean,
        runtimeInactive: Boolean,
        error: Throwable?,
        companies: List<BizCompanySummaryDto>,
        selectedCompanyId: String?,
        moments: List<BizMomentDto>,
        generation: Long,
    ): BusinessWorkspaceSnapshot {
        if (loading) {
            return BusinessWorkspaceSnapshot(BusinessEntryKind.Loading, generation = generation)
        }
        if (sessionExpired) {
            return BusinessWorkspaceSnapshot(
                BusinessEntryKind.SessionExpired,
                message = "Session expired. Sign in again.",
                generation = generation,
            )
        }
        if (offline) {
            return BusinessWorkspaceSnapshot(
                BusinessEntryKind.Offline,
                message = "You appear offline. Business workspace needs a connection.",
                generation = generation,
            )
        }
        when (error) {
            is BusinessApiError.RuntimeInactive ->
                return BusinessWorkspaceSnapshot(
                    BusinessEntryKind.RuntimeUnavailable,
                    message = error.message,
                    generation = generation,
                )
            is BusinessApiError.Unauthorized ->
                return BusinessWorkspaceSnapshot(
                    BusinessEntryKind.Unauthorized,
                    message = error.message,
                    generation = generation,
                )
            is BusinessApiError.Failed, is BusinessApiError.NotFound, is BusinessApiError.Conflict ->
                return BusinessWorkspaceSnapshot(
                    BusinessEntryKind.RecoverableError,
                    message = error.message ?: "Business request failed.",
                    generation = generation,
                )
            null -> Unit
            else ->
                return BusinessWorkspaceSnapshot(
                    BusinessEntryKind.RecoverableError,
                    message = error.message ?: "Business request failed.",
                    generation = generation,
                )
        }
        if (runtimeInactive) {
            return BusinessWorkspaceSnapshot(
                BusinessEntryKind.RuntimeUnavailable,
                message = "Business runtime is inactive. Capabilities fail closed.",
                generation = generation,
            )
        }
        if (companies.isEmpty()) {
            return BusinessWorkspaceSnapshot(
                kind = BusinessEntryKind.NoCompany,
                companies = companies,
                generation = generation,
            )
        }

        val selected = selectedCompanyId?.let { id -> companies.firstOrNull { it.companyId == id } }
        if (companies.size > 1 && selected == null) {
            return BusinessWorkspaceSnapshot(
                kind = BusinessEntryKind.MultiCompanyNoSelection,
                companies = companies,
                generation = generation,
            )
        }
        val company = selected ?: companies.first()
        when (company.status?.uppercase()) {
            "SUSPENDED" ->
                return BusinessWorkspaceSnapshot(
                    BusinessEntryKind.CompanySuspended,
                    companies = companies,
                    selected = company,
                    message = "This company membership is suspended.",
                    generation = generation,
                )
            "CLOSED" ->
                return BusinessWorkspaceSnapshot(
                    BusinessEntryKind.CompanyArchivedUnavailable,
                    companies = companies,
                    selected = company,
                    message = "This company is closed or unavailable.",
                    generation = generation,
                )
        }
        val activeMoments = moments.filter {
            val life = it.lifecycleStatus?.uppercase().orEmpty()
            life !in setOf("ARCHIVED", "CLOSED", "CANCELLED", "DELETED")
        }
        val kind = when {
            companies.size == 1 && activeMoments.isEmpty() -> BusinessEntryKind.SingleCompanyNoMoments
            companies.size == 1 -> BusinessEntryKind.SingleCompanyWithMoments
            activeMoments.isEmpty() -> BusinessEntryKind.MultiCompanySelectedNoMoments
            else -> BusinessEntryKind.MultiCompanySelectedWithMoments
        }
        return BusinessWorkspaceSnapshot(
            kind = kind,
            companies = companies,
            selected = company,
            moments = moments,
            generation = generation,
        )
    }
}
