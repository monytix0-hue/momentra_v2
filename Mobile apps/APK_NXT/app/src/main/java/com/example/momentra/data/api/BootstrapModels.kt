package com.example.momentra.data.api

import com.google.gson.annotations.SerializedName

data class SuccessEnvelope<T>(
    val data: T,
    @SerializedName("correlationId") val correlationId: String? = null,
)

data class MeBootstrapDto(
    @SerializedName("userId") val userId: String,
    @SerializedName("displayName") val displayName: String? = null,
    @SerializedName("email") val email: String? = null,
    @SerializedName("firebaseUid") val firebaseUid: String? = null,
    val capabilities: List<String>? = null,
    @SerializedName("supportedContexts") val supportedContexts: List<String>? = null,
    @SerializedName("featureFlags") val featureFlags: Map<String, Any?>? = null,
    @SerializedName("activeMoments") val activeMoments: ActiveMomentsDto? = null,
)

data class ActiveMomentsDto(
    val personal: List<BootstrapMomentDto>? = null,
    val group: List<BootstrapMomentDto>? = null,
    val business: List<BootstrapMomentDto>? = null,
)

data class BootstrapMomentDto(
    @SerializedName("momentId") val momentId: String,
    val title: String? = null,
    val status: String? = null,
    @SerializedName("momentTypeCode") val momentTypeCode: String? = null,
    @SerializedName("domainCode") val domainCode: String? = null,
    @SerializedName("participantCount") val participantCount: Int? = null,
)

data class BootstrapIdentity(
    val userId: String,
    val displayName: String?,
    val email: String?,
    val firebaseUid: String?,
    val capabilities: List<String>,
    val supportedContexts: List<String>,
    val businessRuntimeActive: Boolean,
    val groupMoments: List<BootstrapMomentDto> = emptyList(),
    val businessMoments: List<BootstrapMomentDto> = emptyList(),
)

fun MeBootstrapDto.toIdentity(): BootstrapIdentity {
    val flags = featureFlags.orEmpty()
    val bizActive = when (val raw = flags["BIZ_V1_RUNTIME"] ?: flags["bizV1Runtime"]) {
        is Boolean -> raw
        is String -> raw.equals("true", ignoreCase = true)
        else -> false
    }
    return BootstrapIdentity(
        userId = userId,
        displayName = displayName,
        email = email,
        firebaseUid = firebaseUid,
        capabilities = capabilities.orEmpty(),
        supportedContexts = supportedContexts.orEmpty().ifEmpty { listOf("personal", "group", "business") },
        businessRuntimeActive = bizActive,
        groupMoments = activeMoments?.group.orEmpty(),
        businessMoments = activeMoments?.business.orEmpty(),
    )
}
