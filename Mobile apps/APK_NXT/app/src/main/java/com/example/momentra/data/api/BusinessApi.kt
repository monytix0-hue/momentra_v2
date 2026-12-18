package com.example.momentra.data.api

import com.google.gson.JsonObject
import com.google.gson.annotations.SerializedName
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

/**
 * Authoritative Biz V1 workspace routes under /v1/biz.
 * Runtime fail-closed unless biz_v1_runtime / BIZ_V1_RUNTIME_ENABLED.
 * Do not call legacy /v1/companies or /v1/business paths.
 */
interface BusinessApiService {
    @GET("v1/biz/foundation")
    suspend fun getFoundation(): SuccessEnvelope<BizFoundationDto>

    @GET("v1/biz/companies")
    suspend fun listCompanies(): SuccessEnvelope<BizCompanyListDto>

    @POST("v1/biz/companies")
    suspend fun createCompany(
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: CreateBizCompanyBody,
    ): SuccessEnvelope<CreateBizCompanyResultDto>

    @GET("v1/biz/companies/{companyId}")
    suspend fun getCompany(@Path("companyId") companyId: String): SuccessEnvelope<BizCompanyDto>

    @POST("v1/biz/companies/{companyId}/context")
    suspend fun selectContext(
        @Path("companyId") companyId: String,
        @Body body: JsonObject = JsonObject(),
    ): SuccessEnvelope<BizCompanyContextDto>

    @PATCH("v1/biz/companies/{companyId}/settings")
    suspend fun updateSettings(
        @Path("companyId") companyId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: UpdateBizCompanySettingsBody,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/biz/companies/{companyId}/memberships")
    suspend fun listMemberships(
        @Path("companyId") companyId: String,
    ): SuccessEnvelope<BizMembershipListDto>

    @POST("v1/biz/companies/{companyId}/invites")
    suspend fun createInvite(
        @Path("companyId") companyId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: InviteBizMemberBody,
    ): SuccessEnvelope<BizInviteResultDto>

    @POST("v1/biz/company-invites/{code}/accept")
    suspend fun acceptInvite(
        @Path("code") code: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject = JsonObject(),
    ): SuccessEnvelope<BizRedeemInviteResultDto>

    @POST("v1/biz/companies/{companyId}/access/revoke")
    suspend fun revokeAccess(
        @Path("companyId") companyId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: RevokeBizAccessBody,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/biz/moment-types")
    suspend fun listMomentTypes(): SuccessEnvelope<JsonObject>

    @GET("v1/biz/companies/{companyId}/moments")
    suspend fun listMoments(
        @Path("companyId") companyId: String,
        @Query("limit") limit: Int = 50,
    ): SuccessEnvelope<BizMomentListDto>

    @POST("v1/biz/companies/{companyId}/setup-drafts")
    suspend fun createSetupDraft(
        @Path("companyId") companyId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: CreateBizSetupDraftBody,
    ): SuccessEnvelope<BizMomentDto>

    @PATCH("v1/biz/moments/{momentId}/setup")
    suspend fun updateSetup(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: UpdateBizSetupBody,
    ): SuccessEnvelope<BizMomentDto>

    @POST("v1/biz/moments/{momentId}/setup/validate")
    suspend fun validateSetup(
        @Path("momentId") momentId: String,
        @Body body: BizCompanyScopedBody,
    ): SuccessEnvelope<BizSetupValidateDto>

    @POST("v1/biz/moments/{momentId}/activate")
    suspend fun activateMoment(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: ActivateBizMomentBody,
    ): SuccessEnvelope<BizMomentDto>

    // --- NXT-B03 master data searches + command gateway ---

    @GET("v1/biz/moments/{momentId}/products")
    suspend fun searchProducts(
        @Path("momentId") momentId: String,
        @Query("companyId") companyId: String,
        @Query("q") q: String? = null,
        @Query("status") status: String? = null,
        @Query("categoryId") categoryId: String? = null,
        @Query("productKind") productKind: String? = null,
        @Query("limit") limit: Int = 50,
    ): SuccessEnvelope<BizProductListDto>

    @GET("v1/biz/moments/{momentId}/categories")
    suspend fun searchCategories(
        @Path("momentId") momentId: String,
        @Query("companyId") companyId: String,
        @Query("q") q: String? = null,
        @Query("status") status: String? = null,
        @Query("parentCategoryId") parentCategoryId: String? = null,
        @Query("limit") limit: Int = 50,
    ): SuccessEnvelope<BizCategoryListDto>

    @GET("v1/biz/moments/{momentId}/parties")
    suspend fun searchParties(
        @Path("momentId") momentId: String,
        @Query("companyId") companyId: String,
        @Query("q") q: String? = null,
        @Query("status") status: String? = null,
        @Query("partyKind") partyKind: String? = null,
        @Query("role") role: String? = null,
        @Query("limit") limit: Int = 50,
    ): SuccessEnvelope<BizPartyListDto>

    @GET("v1/biz/moments/{momentId}/locations")
    suspend fun searchLocations(
        @Path("momentId") momentId: String,
        @Query("companyId") companyId: String,
        @Query("q") q: String? = null,
        @Query("status") status: String? = null,
        @Query("locationKind") locationKind: String? = null,
        @Query("limit") limit: Int = 50,
    ): SuccessEnvelope<BizLocationListDto>

    @GET("v1/biz/companies/{companyId}/uoms")
    suspend fun listUoms(
        @Path("companyId") companyId: String,
        @Query("limit") limit: Int = 100,
    ): SuccessEnvelope<BizUomListDto>

    @GET("v1/biz/companies/{companyId}/accounts")
    suspend fun listAccounts(
        @Path("companyId") companyId: String,
        @Query("enabledOnly") enabledOnly: Boolean = true,
    ): SuccessEnvelope<BizAccountListDto>

    // --- NXT-B04 live Trading read projections (existing /v1/biz routes only) ---

    @GET("v1/biz/moments/{momentId}/capabilities")
    suspend fun getMomentCapabilities(
        @Path("momentId") momentId: String,
        @Query("companyId") companyId: String,
    ): SuccessEnvelope<BizMomentCapabilitiesDto>

    @GET("v1/biz/moments/{momentId}/channels")
    suspend fun listChannels(
        @Path("momentId") momentId: String,
        @Query("companyId") companyId: String,
        @Query("status") status: String? = null,
        @Query("limit") limit: Int = 50,
    ): SuccessEnvelope<BizChannelListDto>

    @GET("v1/biz/companies/{companyId}/obligations")
    suspend fun listObligations(
        @Path("companyId") companyId: String,
        @Query("momentId") momentId: String? = null,
        @Query("obligationKind") obligationKind: String? = null,
        @Query("status") status: String? = null,
    ): SuccessEnvelope<BizObligationListDto>

    @GET("v1/biz/companies/{companyId}/approval-queue")
    suspend fun listApprovalQueue(
        @Path("companyId") companyId: String,
        @Query("momentId") momentId: String? = null,
        @Query("status") status: String? = "PENDING",
    ): SuccessEnvelope<List<BizApprovalRequestDto>>

    @GET("v1/biz/companies/{companyId}/trading-pulse")
    suspend fun getTradingPulse(
        @Path("companyId") companyId: String,
        @Query("momentId") momentId: String,
    ): SuccessEnvelope<TradingPulseProjectionDto>

    @GET("v1/biz/companies/{companyId}/action-center")
    suspend fun getActionCenter(
        @Path("companyId") companyId: String,
        @Query("momentId") momentId: String? = null,
    ): SuccessEnvelope<BizActionCenterDto>

    @GET("v1/biz/companies/{companyId}/connected-moments")
    suspend fun getConnectedMoments(
        @Path("companyId") companyId: String,
        @Query("momentId") momentId: String? = null,
    ): SuccessEnvelope<BizConnectedMomentsDto>

    @GET("v1/biz/companies/{companyId}/search")
    suspend fun companySearch(
        @Path("companyId") companyId: String,
        @Query("q") q: String,
        @Query("momentId") momentId: String? = null,
        @Query("limit") limit: Int? = null,
    ): SuccessEnvelope<BizCompanySearchDto>

    @GET("v1/biz/companies/{companyId}/intelligence-facts")
    suspend fun getIntelligenceFacts(
        @Path("companyId") companyId: String,
        @Query("momentId") momentId: String? = null,
    ): SuccessEnvelope<BizIntelligenceFactsDto>

    /** NXT-B08.2/B08.3 — plans, targets, updates, documents, campaign execution. */
    @GET("v1/biz/companies/{companyId}/plans")
    suspend fun listBusinessPlans(
        @Path("companyId") companyId: String,
        @Query("momentId") momentId: String? = null,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/biz/companies/{companyId}/targets")
    suspend fun listBusinessTargets(
        @Path("companyId") companyId: String,
        @Query("momentId") momentId: String? = null,
        @Query("includeSuperseded") includeSuperseded: Boolean? = null,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/biz/companies/{companyId}/updates")
    suspend fun listBusinessUpdates(
        @Path("companyId") companyId: String,
        @Query("momentId") momentId: String? = null,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/biz/companies/{companyId}/documents")
    suspend fun listBusinessDocuments(
        @Path("companyId") companyId: String,
        @Query("momentId") momentId: String? = null,
        @Query("categoryCode") categoryCode: String? = null,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/biz/companies/{companyId}/campaign-execution")
    suspend fun getCampaignExecution(
        @Path("companyId") companyId: String,
        @Query("momentId") momentId: String? = null,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/biz/commands")
    suspend fun postCommand(
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: BizCommandRequestBody,
    ): SuccessEnvelope<JsonObject>
}

data class BizFoundationDto(
    val status: String? = null,
    @SerializedName("runtimeEnabled") val runtimeEnabled: Boolean? = null,
    @SerializedName("canonicalMomentTypes") val canonicalMomentTypes: List<String>? = null,
)

data class BizCompanyListDto(
    val items: List<BizCompanySummaryDto> = emptyList(),
    val count: Int = 0,
)

data class BizCompanySummaryDto(
    @SerializedName("companyId") val companyId: String,
    @SerializedName("displayName") val displayName: String? = null,
    @SerializedName("baseCurrencyCode") val baseCurrencyCode: String? = null,
    val status: String? = null,
    val version: Int? = null,
    @SerializedName("viewerRoleCode") val viewerRoleCode: String? = null,
    @SerializedName("membershipId") val membershipId: String? = null,
)

data class BizCompanyDto(
    @SerializedName("companyId") val companyId: String,
    @SerializedName("displayName") val displayName: String? = null,
    @SerializedName("baseCurrencyCode") val baseCurrencyCode: String? = null,
    val status: String? = null,
    val settings: Map<String, Any?>? = null,
    val version: Int? = null,
    @SerializedName("viewerRoleCode") val viewerRoleCode: String? = null,
)

data class BizCompanyContextDto(
    @SerializedName("companyId") val companyId: String,
    val status: String? = null,
    @SerializedName("viewerRoleCode") val viewerRoleCode: String? = null,
    @SerializedName("membershipId") val membershipId: String? = null,
    @SerializedName("membershipStatus") val membershipStatus: String? = null,
)

data class CreateBizCompanyBody(
    @SerializedName("displayName") val displayName: String,
    @SerializedName("baseCurrencyCode") val baseCurrencyCode: String = "INR",
    val settings: Map<String, Any?> = emptyMap(),
)

data class CreateBizCompanyResultDto(
    @SerializedName("companyId") val companyId: String,
    @SerializedName("membershipId") val membershipId: String? = null,
    @SerializedName("displayName") val displayName: String? = null,
    @SerializedName("baseCurrencyCode") val baseCurrencyCode: String? = null,
    @SerializedName("roleCode") val roleCode: String? = null,
    val version: Int? = null,
    val status: String? = null,
)

data class UpdateBizCompanySettingsBody(
    @SerializedName("displayName") val displayName: String? = null,
    val settings: Map<String, Any?>? = null,
    @SerializedName("expectedVersion") val expectedVersion: Int,
)

data class InviteBizMemberBody(
    @SerializedName("roleCode") val roleCode: String = "ROLE-TPL-VIEWER",
    @SerializedName("expiresInHours") val expiresInHours: Int = 168,
)

data class BizInviteResultDto(
    @SerializedName("inviteId") val inviteId: String? = null,
    @SerializedName("inviteCode") val inviteCode: String? = null,
    @SerializedName("invitePath") val invitePath: String? = null,
    @SerializedName("expiresAt") val expiresAt: String? = null,
    @SerializedName("roleCode") val roleCode: String? = null,
)

data class BizRedeemInviteResultDto(
    @SerializedName("membershipId") val membershipId: String? = null,
    @SerializedName("companyId") val companyId: String? = null,
    @SerializedName("roleCode") val roleCode: String? = null,
)

data class RevokeBizAccessBody(
    @SerializedName("membershipId") val membershipId: String,
    @SerializedName("expectedVersion") val expectedVersion: Int? = null,
)

data class BizMembershipListDto(
    @SerializedName("companyId") val companyId: String? = null,
    val items: List<BizMembershipDto> = emptyList(),
    val count: Int = 0,
)

data class BizMembershipDto(
    @SerializedName("membershipId") val membershipId: String,
    @SerializedName("companyId") val companyId: String? = null,
    @SerializedName("userId") val userId: String? = null,
    @SerializedName("roleCode") val roleCode: String? = null,
    val status: String? = null,
    val version: Int? = null,
)

data class BizMomentListDto(
    val items: List<BizMomentDto> = emptyList(),
    val count: Int? = null,
)

data class BizMomentDto(
    @SerializedName("momentId") val momentId: String,
    @SerializedName("companyId") val companyId: String? = null,
    @SerializedName("momentType") val momentType: String? = null,
    @SerializedName("displayName") val displayName: String? = null,
    @SerializedName("lifecycleStatus") val lifecycleStatus: String? = null,
    @SerializedName("setupStatus") val setupStatus: String? = null,
    @SerializedName("operatingModel") val operatingModel: String? = null,
    val version: Int? = null,
    @SerializedName("setupConfig") val setupConfig: Map<String, Any?>? = null,
)

data class CreateBizSetupDraftBody(
    @SerializedName("momentType") val momentType: String,
    @SerializedName("displayName") val displayName: String,
    val description: String? = null,
    @SerializedName("operatingModel") val operatingModel: String? = null,
    @SerializedName("accessMode") val accessMode: String = "COMPANY",
    @SerializedName("setupConfig") val setupConfig: Map<String, Any?> = emptyMap(),
)

data class UpdateBizSetupBody(
    @SerializedName("companyId") val companyId: String,
    @SerializedName("displayName") val displayName: String? = null,
    val description: String? = null,
    @SerializedName("operatingModel") val operatingModel: String? = null,
    @SerializedName("setupConfig") val setupConfig: Map<String, Any?>? = null,
    @SerializedName("expectedVersion") val expectedVersion: Int? = null,
)

data class BizCompanyScopedBody(
    @SerializedName("companyId") val companyId: String,
)

data class ActivateBizMomentBody(
    @SerializedName("companyId") val companyId: String,
    @SerializedName("expectedVersion") val expectedVersion: Int? = null,
)

data class BizSetupValidateDto(
    val valid: Boolean? = null,
    val errors: List<String>? = null,
)

data class BizProductListDto(val items: List<BizProductDto> = emptyList(), val totalCount: Int? = null)
data class BizCategoryListDto(val items: List<BizCategoryDto> = emptyList(), val totalCount: Int? = null)
data class BizPartyListDto(val items: List<BizPartyDto> = emptyList(), val totalCount: Int? = null)
data class BizLocationListDto(val items: List<BizLocationDto> = emptyList(), val totalCount: Int? = null)
data class BizUomListDto(val items: List<BizUomDto> = emptyList(), val totalCount: Int? = null)
data class BizAccountListDto(val items: List<BizAccountDto> = emptyList(), val totalCount: Int? = null)

data class BizProductDto(
    @SerializedName("productId") val productId: String,
    @SerializedName("companyId") val companyId: String? = null,
    @SerializedName("skuCode") val skuCode: String? = null,
    @SerializedName("displayName") val displayName: String? = null,
    @SerializedName("productKind") val productKind: String? = null,
    @SerializedName("categoryId") val categoryId: String? = null,
    @SerializedName("baseUomId") val baseUomId: String? = null,
    val status: String? = null,
    val version: Int? = null,
    val attributes: Map<String, Any?>? = null,
)

data class BizCategoryDto(
    @SerializedName("categoryId") val categoryId: String,
    @SerializedName("companyId") val companyId: String? = null,
    @SerializedName("displayName") val displayName: String? = null,
    @SerializedName("parentCategoryId") val parentCategoryId: String? = null,
    val status: String? = null,
)

data class BizPartyDto(
    @SerializedName("partyId") val partyId: String,
    @SerializedName("companyId") val companyId: String? = null,
    @SerializedName("displayName") val displayName: String? = null,
    @SerializedName("partyKind") val partyKind: String? = null,
    val roles: List<String>? = null,
    val status: String? = null,
)

data class BizLocationDto(
    @SerializedName("locationId") val locationId: String,
    @SerializedName("companyId") val companyId: String? = null,
    @SerializedName("displayName") val displayName: String? = null,
    @SerializedName("locationKind") val locationKind: String? = null,
    val status: String? = null,
)

data class BizUomDto(
    @SerializedName("uomId") val uomId: String,
    @SerializedName("companyId") val companyId: String? = null,
    val code: String? = null,
    @SerializedName("displayName") val displayName: String? = null,
    @SerializedName("decimalScale") val decimalScale: Int? = null,
)

data class BizAccountDto(
    @SerializedName("companyAccountId") val companyAccountId: String,
    @SerializedName("accountCode") val accountCode: String? = null,
    @SerializedName("accountInstanceKey") val accountInstanceKey: String? = null,
    val enabled: Boolean? = null,
    @SerializedName("displayName") val displayName: String? = null,
    @SerializedName("accountClass") val accountClass: String? = null,
)

data class BizCommandRequestBody(
    @SerializedName("commandType") val commandType: String,
    @SerializedName("schemaVersion") val schemaVersion: String = "biz.v1",
    @SerializedName("companyId") val companyId: String,
    @SerializedName("momentId") val momentId: String? = null,
    val payload: Map<String, Any?> = emptyMap(),
    @SerializedName("clientCommandId") val clientCommandId: String? = null,
)

data class BizMomentCapabilitiesDto(
    @SerializedName("momentId") val momentId: String? = null,
    @SerializedName("companyId") val companyId: String? = null,
    @SerializedName("momentType") val momentType: String? = null,
    @SerializedName("enabledCapabilities") val enabledCapabilities: List<String> = emptyList(),
    @SerializedName("availableActions") val availableActions: List<String> = emptyList(),
    @SerializedName("permittedActions") val permittedActions: List<String> = emptyList(),
)

data class BizChannelListDto(
    val items: List<BizChannelDto> = emptyList(),
    val totalCount: Int? = null,
)

data class BizChannelDto(
    @SerializedName("channelId") val channelId: String,
    @SerializedName("companyId") val companyId: String? = null,
    @SerializedName("displayName") val displayName: String? = null,
    @SerializedName("channelKind") val channelKind: String? = null,
    val status: String? = null,
)

data class BizObligationListDto(
    val items: List<BizObligationDto> = emptyList(),
)

data class BizObligationDto(
    @SerializedName("obligationId") val obligationId: String,
    @SerializedName("companyId") val companyId: String? = null,
    @SerializedName("momentId") val momentId: String? = null,
    @SerializedName("obligationKind") val obligationKind: String? = null,
    @SerializedName("partyId") val partyId: String? = null,
    @SerializedName("currencyCode") val currencyCode: String? = null,
    @SerializedName("originalAmount") val originalAmount: String? = null,
    @SerializedName("outstandingAmount") val outstandingAmount: String? = null,
    val status: String? = null,
    @SerializedName("dueOn") val dueOn: String? = null,
    @SerializedName("accountingCompleteness") val accountingCompleteness: String? = null,
    @SerializedName("settlementEligible") val settlementEligible: Boolean? = null,
)

data class BizApprovalRequestDto(
    @SerializedName("approvalRequestId") val approvalRequestId: String,
    @SerializedName("companyId") val companyId: String? = null,
    @SerializedName("momentId") val momentId: String? = null,
    @SerializedName("actionCode") val actionCode: String? = null,
    val status: String? = null,
    @SerializedName("submittedByUserId") val submittedByUserId: String? = null,
    val version: Int? = null,
    @SerializedName("createdAt") val createdAt: String? = null,
)

data class BizActionCenterDto(
    @SerializedName("queryId") val queryId: String? = null,
    @SerializedName("companyId") val companyId: String? = null,
    @SerializedName("momentId") val momentId: String? = null,
    val items: List<BizActionCenterItemDto> = emptyList(),
)

data class BizActionCenterItemDto(
    @SerializedName("itemId") val itemId: String,
    val kind: String? = null,
    val title: String? = null,
    val subtitle: String? = null,
    @SerializedName("momentId") val momentId: String? = null,
    @SerializedName("lifecycleStatus") val lifecycleStatus: String? = null,
    val priority: String? = null,
    @SerializedName("sourceRecordType") val sourceRecordType: String? = null,
    @SerializedName("sourceRecordId") val sourceRecordId: String? = null,
    @SerializedName("eligibleActions") val eligibleActions: List<String> = emptyList(),
    @SerializedName("requiredPermission") val requiredPermission: String? = null,
)

data class BizConnectedMomentsDto(
    @SerializedName("queryId") val queryId: String? = null,
    val items: List<BizConnectedMomentEdgeDto> = emptyList(),
    @SerializedName("unavailableReason") val unavailableReason: String? = null,
)

data class BizConnectedMomentEdgeDto(
    @SerializedName("relationshipId") val relationshipId: String,
    @SerializedName("relationshipType") val relationshipType: String? = null,
    @SerializedName("sourceMomentId") val sourceMomentId: String? = null,
    @SerializedName("destinationMomentId") val destinationMomentId: String? = null,
    @SerializedName("sourceRecordId") val sourceRecordId: String? = null,
    val status: String? = null,
)

data class BizCompanySearchDto(
    @SerializedName("queryId") val queryId: String? = null,
    val q: String? = null,
    val items: List<BizSearchHitDto> = emptyList(),
    val truncated: Boolean? = null,
)

data class BizSearchHitDto(
    @SerializedName("entityType") val entityType: String? = null,
    @SerializedName("entityId") val entityId: String,
    @SerializedName("displayName") val displayName: String? = null,
    @SerializedName("momentId") val momentId: String? = null,
    val subtitle: String? = null,
)

data class BizIntelligenceFactsDto(
    @SerializedName("queryId") val queryId: String? = null,
    val insights: List<BizIntelligenceInsightDto> = emptyList(),
)

data class BizIntelligenceInsightDto(
    @SerializedName("insightId") val insightId: String,
    val title: String? = null,
    val definition: String? = null,
    val value: String? = null,
    val unit: String? = null,
    val period: String? = null,
    val coverage: String? = null,
)
