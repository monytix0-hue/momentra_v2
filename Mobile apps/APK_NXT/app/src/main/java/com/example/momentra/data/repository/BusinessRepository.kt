package com.example.momentra.data.repository

import com.example.momentra.data.api.ActivateBizMomentBody
import com.example.momentra.data.api.ApiClient
import com.example.momentra.data.api.BizAccountDto
import com.example.momentra.data.api.BizActionCenterDto
import com.example.momentra.data.api.BizApprovalRequestDto
import com.example.momentra.data.api.BizCategoryDto
import com.example.momentra.data.api.BizChannelDto
import com.example.momentra.data.api.BizCommandRequestBody
import com.example.momentra.data.api.BizCompanyContextDto
import com.example.momentra.data.api.BizCompanyDto
import com.example.momentra.data.api.BizCompanyScopedBody
import com.example.momentra.data.api.BizCompanySearchDto
import com.example.momentra.data.api.BizCompanySummaryDto
import com.example.momentra.data.api.BizConnectedMomentsDto
import com.example.momentra.data.api.BizFoundationDto
import com.example.momentra.data.api.BizIntelligenceFactsDto
import com.example.momentra.data.api.BizInviteResultDto
import com.example.momentra.data.api.BizLocationDto
import com.example.momentra.data.api.BizMembershipDto
import com.example.momentra.data.api.BizMomentCapabilitiesDto
import com.example.momentra.data.api.BizMomentDto
import com.example.momentra.data.api.BizObligationDto
import com.example.momentra.data.api.BizPartyDto
import com.example.momentra.data.api.BizProductDto
import com.example.momentra.data.api.BizRedeemInviteResultDto
import com.example.momentra.data.api.BizSetupValidateDto
import com.example.momentra.data.api.BizUomDto
import com.example.momentra.data.api.CreateBizCompanyBody
import com.example.momentra.data.api.CreateBizCompanyResultDto
import com.example.momentra.data.api.CreateBizSetupDraftBody
import com.example.momentra.data.api.InviteBizMemberBody
import com.example.momentra.data.api.RevokeBizAccessBody
import com.example.momentra.data.api.TradingPulseProjectionDto
import com.example.momentra.data.api.UpdateBizCompanySettingsBody
import com.example.momentra.data.api.UpdateBizSetupBody
import com.google.gson.JsonObject
import retrofit2.HttpException
import java.util.UUID

sealed class BusinessApiError(message: String) : Exception(message) {
    class RuntimeInactive(message: String) : BusinessApiError(message)
    class Unauthorized(message: String) : BusinessApiError(message)
    class NotFound(message: String) : BusinessApiError(message)
    class Conflict(message: String) : BusinessApiError(message)
    class Failed(message: String) : BusinessApiError(message)
}

class BusinessRepository(
    private val api: com.example.momentra.data.api.BusinessApiService = ApiClient.businessApi,
) {
    fun newIdempotencyKey(): String = UUID.randomUUID().toString()

    suspend fun foundation(): Result<BizFoundationDto> = runCatching {
        mapHttp { api.getFoundation().data }
    }

    suspend fun listCompanies(): Result<List<BizCompanySummaryDto>> = runCatching {
        mapHttp { api.listCompanies().data.items }
    }

    suspend fun createCompany(
        displayName: String,
        baseCurrencyCode: String = "INR",
        countryCode: String? = null,
        idempotencyKey: String = newIdempotencyKey(),
    ): Result<CreateBizCompanyResultDto> = runCatching {
        val settings = buildMap<String, Any?> {
            if (!countryCode.isNullOrBlank()) put("countryCode", countryCode.uppercase())
        }
        mapHttp {
            api.createCompany(
                idempotencyKey = idempotencyKey,
                body = CreateBizCompanyBody(
                    displayName = displayName.trim(),
                    baseCurrencyCode = baseCurrencyCode.uppercase(),
                    settings = settings,
                ),
            ).data
        }
    }

    suspend fun getCompany(companyId: String): Result<BizCompanyDto> = runCatching {
        mapHttp { api.getCompany(companyId).data }
    }

    suspend fun selectContext(companyId: String): Result<BizCompanyContextDto> = runCatching {
        mapHttp { api.selectContext(companyId).data }
    }

    suspend fun updateDisplayName(
        companyId: String,
        displayName: String,
        expectedVersion: Int,
        idempotencyKey: String = newIdempotencyKey(),
    ): Result<Unit> = runCatching {
        mapHttp {
            api.updateSettings(
                companyId = companyId,
                idempotencyKey = idempotencyKey,
                body = UpdateBizCompanySettingsBody(
                    displayName = displayName.trim(),
                    expectedVersion = expectedVersion,
                ),
            )
            Unit
        }
    }

    suspend fun listMemberships(companyId: String): Result<List<BizMembershipDto>> = runCatching {
        mapHttp { api.listMemberships(companyId).data.items }
    }

    suspend fun inviteMember(
        companyId: String,
        roleCode: String = "ROLE-TPL-VIEWER",
        idempotencyKey: String = newIdempotencyKey(),
    ): Result<BizInviteResultDto> = runCatching {
        mapHttp {
            api.createInvite(
                companyId = companyId,
                idempotencyKey = idempotencyKey,
                body = InviteBizMemberBody(roleCode = roleCode),
            ).data
        }
    }

    suspend fun acceptInvite(
        code: String,
        idempotencyKey: String = newIdempotencyKey(),
    ): Result<BizRedeemInviteResultDto> = runCatching {
        mapHttp { api.acceptInvite(code = code.trim(), idempotencyKey = idempotencyKey).data }
    }

    suspend fun revokeAccess(
        companyId: String,
        membershipId: String,
        expectedVersion: Int? = null,
        idempotencyKey: String = newIdempotencyKey(),
    ): Result<Unit> = runCatching {
        mapHttp {
            api.revokeAccess(
                companyId = companyId,
                idempotencyKey = idempotencyKey,
                body = RevokeBizAccessBody(membershipId = membershipId, expectedVersion = expectedVersion),
            )
            Unit
        }
    }

    suspend fun listMoments(companyId: String): Result<List<BizMomentDto>> = runCatching {
        mapHttp { api.listMoments(companyId).data.items }
    }

    suspend fun createSetupDraft(
        companyId: String,
        momentType: String,
        displayName: String,
        description: String? = null,
        operatingModel: String? = null,
        setupConfig: Map<String, Any?> = emptyMap(),
        idempotencyKey: String = newIdempotencyKey(),
    ): Result<BizMomentDto> = runCatching {
        mapHttp {
            api.createSetupDraft(
                companyId = companyId,
                idempotencyKey = idempotencyKey,
                body = CreateBizSetupDraftBody(
                    momentType = momentType,
                    displayName = displayName.trim(),
                    description = description?.trim()?.takeIf { it.isNotEmpty() },
                    operatingModel = operatingModel,
                    setupConfig = setupConfig,
                ),
            ).data
        }
    }

    suspend fun updateSetup(
        momentId: String,
        companyId: String,
        displayName: String? = null,
        description: String? = null,
        operatingModel: String? = null,
        setupConfig: Map<String, Any?>? = null,
        expectedVersion: Int? = null,
        idempotencyKey: String = newIdempotencyKey(),
    ): Result<BizMomentDto> = runCatching {
        mapHttp {
            api.updateSetup(
                momentId = momentId,
                idempotencyKey = idempotencyKey,
                body = UpdateBizSetupBody(
                    companyId = companyId,
                    displayName = displayName?.trim(),
                    description = description?.trim()?.takeIf { it.isNotEmpty() },
                    operatingModel = operatingModel,
                    setupConfig = setupConfig,
                    expectedVersion = expectedVersion,
                ),
            ).data
        }
    }

    suspend fun validateSetup(
        momentId: String,
        companyId: String,
    ): Result<BizSetupValidateDto> = runCatching {
        mapHttp {
            api.validateSetup(
                momentId = momentId,
                body = BizCompanyScopedBody(companyId = companyId),
            ).data
        }
    }

    suspend fun activateMoment(
        momentId: String,
        companyId: String,
        expectedVersion: Int? = null,
        idempotencyKey: String = newIdempotencyKey(),
    ): Result<BizMomentDto> = runCatching {
        mapHttp {
            api.activateMoment(
                momentId = momentId,
                idempotencyKey = idempotencyKey,
                body = ActivateBizMomentBody(
                    companyId = companyId,
                    expectedVersion = expectedVersion,
                ),
            ).data
        }
    }

    suspend fun searchProducts(
        companyId: String,
        momentId: String,
        q: String? = null,
        categoryId: String? = null,
        status: String? = "ACTIVE",
    ): Result<List<BizProductDto>> = runCatching {
        mapHttp {
            api.searchProducts(
                momentId = momentId,
                companyId = companyId,
                q = q,
                status = status,
                categoryId = categoryId,
            ).data.items
        }
    }

    suspend fun searchCategories(
        companyId: String,
        momentId: String,
        q: String? = null,
        status: String? = "ACTIVE",
        parentCategoryId: String? = null,
    ): Result<List<BizCategoryDto>> = runCatching {
        mapHttp {
            api.searchCategories(
                momentId = momentId,
                companyId = companyId,
                q = q,
                status = status,
                parentCategoryId = parentCategoryId,
            ).data.items
        }
    }

    suspend fun searchParties(
        companyId: String,
        momentId: String,
        q: String? = null,
        role: String? = null,
        status: String? = "ACTIVE",
    ): Result<List<BizPartyDto>> = runCatching {
        mapHttp {
            api.searchParties(momentId, companyId, q = q, status = status, role = role).data.items
        }
    }

    suspend fun searchLocations(
        companyId: String,
        momentId: String,
        q: String? = null,
        locationKind: String? = null,
        status: String? = "ACTIVE",
    ): Result<List<BizLocationDto>> = runCatching {
        mapHttp {
            api.searchLocations(
                momentId = momentId,
                companyId = companyId,
                q = q,
                status = status,
                locationKind = locationKind,
            ).data.items
        }
    }

    suspend fun listUoms(companyId: String): Result<List<BizUomDto>> = runCatching {
        mapHttp { api.listUoms(companyId).data.items }
    }

    suspend fun listAccounts(companyId: String): Result<List<BizAccountDto>> = runCatching {
        mapHttp { api.listAccounts(companyId).data.items }
    }

    suspend fun getMomentCapabilities(
        companyId: String,
        momentId: String,
    ): Result<BizMomentCapabilitiesDto> = runCatching {
        mapHttp { api.getMomentCapabilities(momentId = momentId, companyId = companyId).data }
    }

    suspend fun listChannels(
        companyId: String,
        momentId: String,
        status: String? = "ACTIVE",
    ): Result<List<BizChannelDto>> = runCatching {
        mapHttp { api.listChannels(momentId = momentId, companyId = companyId, status = status).data.items }
    }

    suspend fun listObligations(
        companyId: String,
        momentId: String? = null,
        obligationKind: String? = null,
        status: String? = null,
    ): Result<List<BizObligationDto>> = runCatching {
        mapHttp {
            api.listObligations(
                companyId = companyId,
                momentId = momentId,
                obligationKind = obligationKind,
                status = status,
            ).data.items
        }
    }

    suspend fun getTradingPulse(
        companyId: String,
        momentId: String,
    ): Result<TradingPulseProjectionDto> = runCatching {
        mapHttp { api.getTradingPulse(companyId = companyId, momentId = momentId).data }
    }

    suspend fun listApprovalQueue(
        companyId: String,
        momentId: String? = null,
        status: String? = "PENDING",
    ): Result<List<BizApprovalRequestDto>> = runCatching {
        mapHttp {
            api.listApprovalQueue(
                companyId = companyId,
                momentId = momentId,
                status = status,
            ).data
        }
    }

    suspend fun getActionCenter(
        companyId: String,
        momentId: String? = null,
    ): Result<BizActionCenterDto> = runCatching {
        mapHttp { api.getActionCenter(companyId = companyId, momentId = momentId).data }
    }

    suspend fun getConnectedMoments(
        companyId: String,
        momentId: String? = null,
    ): Result<BizConnectedMomentsDto> = runCatching {
        mapHttp { api.getConnectedMoments(companyId = companyId, momentId = momentId).data }
    }

    suspend fun companySearch(
        companyId: String,
        q: String,
        momentId: String? = null,
    ): Result<BizCompanySearchDto> = runCatching {
        mapHttp { api.companySearch(companyId = companyId, q = q, momentId = momentId).data }
    }

    suspend fun getIntelligenceFacts(
        companyId: String,
        momentId: String? = null,
    ): Result<BizIntelligenceFactsDto> = runCatching {
        mapHttp { api.getIntelligenceFacts(companyId = companyId, momentId = momentId).data }
    }

    suspend fun listBusinessPlans(companyId: String, momentId: String? = null): Result<JsonObject> =
        runCatching { mapHttp { api.listBusinessPlans(companyId, momentId).data } }

    suspend fun listBusinessTargets(
        companyId: String,
        momentId: String? = null,
        includeSuperseded: Boolean = false,
    ): Result<JsonObject> = runCatching {
        mapHttp { api.listBusinessTargets(companyId, momentId, includeSuperseded).data }
    }

    suspend fun listBusinessUpdates(companyId: String, momentId: String? = null): Result<JsonObject> =
        runCatching { mapHttp { api.listBusinessUpdates(companyId, momentId).data } }

    suspend fun listBusinessDocuments(
        companyId: String,
        momentId: String? = null,
        categoryCode: String? = null,
    ): Result<JsonObject> = runCatching {
        mapHttp { api.listBusinessDocuments(companyId, momentId, categoryCode).data }
    }

    suspend fun getCampaignExecution(companyId: String, momentId: String? = null): Result<JsonObject> =
        runCatching { mapHttp { api.getCampaignExecution(companyId, momentId).data } }

    /**
     * Typed command gateway. Payload fields are merged with companyId/momentId at the envelope
     * level — do not spoof actorUserId / ownerUserId from the client.
     */
    suspend fun postCommand(
        commandType: String,
        companyId: String,
        momentId: String? = null,
        payload: Map<String, Any?> = emptyMap(),
        idempotencyKey: String = newIdempotencyKey(),
        clientCommandId: String? = idempotencyKey,
    ): Result<JsonObject> = runCatching {
        mapHttp {
            api.postCommand(
                idempotencyKey = idempotencyKey,
                body = BizCommandRequestBody(
                    commandType = commandType,
                    companyId = companyId,
                    momentId = momentId,
                    payload = payload,
                    clientCommandId = clientCommandId,
                ),
            ).data
        }
    }

    private inline fun <T> mapHttp(block: () -> T): T {
        try {
            return block()
        } catch (e: HttpException) {
            val raw = e.response()?.errorBody()?.string().orEmpty()
            val msg = humanizeBizErrorBody(raw, e.message().orEmpty(), e.code())
            throw when (e.code()) {
                501 -> BusinessApiError.RuntimeInactive(
                    if (msg.contains("BIZ_RUNTIME", ignoreCase = true) || msg.contains("inactive", ignoreCase = true)) {
                        "Business runtime is inactive. Capabilities fail closed."
                    } else {
                        msg.ifBlank { "Business operation unavailable (501)." }
                    },
                )
                401, 403 -> BusinessApiError.Unauthorized(msg.ifBlank { "Not authorized for this company workspace." })
                404 -> BusinessApiError.NotFound(msg.ifBlank { "Company or membership not found." })
                409 -> BusinessApiError.Conflict(msg.ifBlank { "Version conflict. Refresh and retry." })
                else -> BusinessApiError.Failed(msg.ifBlank { "Business request failed (${e.code()})." })
            }
        }
    }
}

/** Never surface Express/HTML error pages in the Business shell. */
internal fun humanizeBizErrorBody(raw: String, fallback: String, code: Int): String {
    val trimmed = raw.trim()
    if (trimmed.isEmpty()) return fallback
    if (trimmed.startsWith("{")) {
        // Prefer JSON message when present.
        val messageMatch = Regex("\"message\"\\s*:\\s*\"([^\"]+)\"").find(trimmed)
        if (messageMatch != null) return messageMatch.groupValues[1]
    }
    val pre = Regex("(?is)<pre[^>]*>(.*?)</pre>").find(trimmed)?.groupValues?.getOrNull(1)?.trim()
    val plain = when {
        !pre.isNullOrBlank() -> pre
        trimmed.contains("<html", ignoreCase = true) || trimmed.contains("<!DOCTYPE", ignoreCase = true) ->
            trimmed.replace(Regex("(?is)<[^>]+>"), " ").replace(Regex("\\s+"), " ").trim()
        else -> trimmed
    }
    return when {
        plain.contains("Cannot GET /v1/biz", ignoreCase = true) ||
            plain.contains("Cannot POST /v1/biz", ignoreCase = true) ->
            "Business workspace API is not available on this server yet (HTTP $code)."
        plain.length > 240 -> plain.take(240).trimEnd() + "…"
        else -> plain.ifBlank { fallback }
    }
}
