package com.example.momentra.data.api

import com.google.gson.JsonObject
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

/**
 * Live Group Trip routes. Locators in HTML are not invented paths.
 */
interface GroupApiService {
    @GET("v1/me")
    suspend fun getMe(): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments")
    suspend fun listMoments(
        @Query("limit") limit: Int = 50,
        @Query("lifecycle") lifecycle: String = "active",
    ): SuccessEnvelope<JsonObject>

    @POST("v1/moments")
    suspend fun createMoment(
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/activate")
    suspend fun activateMoment(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/discard-draft")
    suspend fun discardDraft(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/setup")
    suspend fun getSetup(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/pulse")
    suspend fun getPulse(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/life")
    suspend fun getLife(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/memory")
    suspend fun getMemory(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/finance")
    suspend fun getFinance(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/actions")
    suspend fun getActions(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/activity")
    suspend fun getActivity(
        @Path("momentId") momentId: String,
        @Query("limit") limit: Int = 20,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/budget")
    suspend fun getBudget(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @PATCH("v1/group/moments/{momentId}/budget")
    suspend fun patchBudget(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/participants")
    suspend fun getParticipants(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @PATCH("v1/group/moments/{momentId}/participants/{participantId}")
    suspend fun patchParticipant(
        @Path("momentId") momentId: String,
        @Path("participantId") participantId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/group/moments/{momentId}/participants/{participantId}/remove")
    suspend fun removeParticipant(
        @Path("momentId") momentId: String,
        @Path("participantId") participantId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/planning-items")
    suspend fun getPlanningItems(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/planning-items")
    suspend fun postPlanningItem(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @PATCH("v1/moments/{momentId}/planning-items/{planningItemId}")
    suspend fun patchPlanningItem(
        @Path("momentId") momentId: String,
        @Path("planningItemId") planningItemId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/bookings")
    suspend fun getBookings(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/bookings")
    suspend fun postBooking(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @PATCH("v1/moments/{momentId}/bookings/{bookingId}")
    suspend fun patchBooking(
        @Path("momentId") momentId: String,
        @Path("bookingId") bookingId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @DELETE("v1/moments/{momentId}/bookings/{bookingId}")
    suspend fun deleteBooking(
        @Path("momentId") momentId: String,
        @Path("bookingId") bookingId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/group-expenses")
    suspend fun getExpenses(
        @Path("momentId") momentId: String,
        @Query("limit") limit: Int = 50,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/group-expenses")
    suspend fun postExpense(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/moments/{momentId}/contributions")
    suspend fun getContributions(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/contributions")
    suspend fun postContribution(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/moments/{momentId}/settlements")
    suspend fun getSettlements(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/settlements")
    suspend fun postSettlement(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/tasks")
    suspend fun getTasks(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/tasks")
    suspend fun postTask(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/polls")
    suspend fun getPolls(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/polls")
    suspend fun postPoll(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/polls/{pollId}/votes")
    suspend fun postVote(
        @Path("pollId") pollId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/updates")
    suspend fun getUpdates(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/updates")
    suspend fun postUpdate(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/memories")
    suspend fun getMemories(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/memories")
    suspend fun postMemory(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/attendance")
    suspend fun getAttendance(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/attendance")
    suspend fun postAttendance(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/milestones")
    suspend fun postMilestone(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/participants")
    suspend fun postParticipant(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/group/invites")
    suspend fun mintInvite(
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/group/invites/{code}")
    suspend fun previewInvite(@Path("code") code: String): SuccessEnvelope<JsonObject>

    @POST("v1/group/invites/{code}/redeem")
    suspend fun redeemInvite(
        @Path("code") code: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/moments/{momentId}/story")
    suspend fun getStory(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/vendors")
    suspend fun getVendors(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/vendors")
    suspend fun postVendor(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/wedding-records")
    suspend fun getWeddingRecords(
        @Path("momentId") momentId: String,
        @Query("kind") kind: String? = null,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/wedding-records")
    suspend fun postWeddingRecord(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @PATCH("v1/moments/{momentId}/wedding-records/{weddingRecordId}")
    suspend fun patchWeddingRecord(
        @Path("momentId") momentId: String,
        @Path("weddingRecordId") weddingRecordId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @DELETE("v1/moments/{momentId}/wedding-records/{weddingRecordId}")
    suspend fun deleteWeddingRecord(
        @Path("momentId") momentId: String,
        @Path("weddingRecordId") weddingRecordId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/group-records")
    suspend fun getGroupRecords(
        @Path("momentId") momentId: String,
        @Query("kind") kind: String? = null,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/group-records")
    suspend fun postGroupRecord(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @PATCH("v1/moments/{momentId}/group-records/{groupRecordId}")
    suspend fun patchGroupRecord(
        @Path("momentId") momentId: String,
        @Path("groupRecordId") groupRecordId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @DELETE("v1/moments/{momentId}/group-records/{groupRecordId}")
    suspend fun deleteGroupRecord(
        @Path("momentId") momentId: String,
        @Path("groupRecordId") groupRecordId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/group/moments/{momentId}/living-rules")
    suspend fun getLivingRules(@Path("momentId") momentId: String): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/living-rules")
    suspend fun postLivingRule(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>
}
