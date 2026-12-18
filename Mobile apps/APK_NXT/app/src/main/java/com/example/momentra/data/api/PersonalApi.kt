package com.example.momentra.data.api

import com.google.gson.JsonElement
import com.google.gson.JsonObject
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

/**
 * Verified HEAD Personal routes. Locators in HTML are not routes (R02).
 * Budgets, bills and Personal goals are mounted on this tree.
 */
interface PersonalApiService {
    @GET("v1/personal/pulse")
    suspend fun getPulse(): SuccessEnvelope<JsonObject>

    @GET("v1/personal/activity")
    suspend fun getActivity(
        @Query("limit") limit: Int = 100,
        @Query("cursor") cursor: String? = null,
        @Query("momentId") momentId: String? = null,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/personal/life")
    suspend fun getLife(): SuccessEnvelope<JsonObject>

    @GET("v1/personal/memory")
    suspend fun getMemory(): SuccessEnvelope<JsonObject>

    @GET("v1/personal/experience")
    suspend fun getExperience(): SuccessEnvelope<JsonObject>

    @GET("v1/personal/moments")
    suspend fun getMoments(@Query("limit") limit: Int = 20): SuccessEnvelope<JsonObject>

    @GET("v1/personal/attention")
    suspend fun getAttention(): SuccessEnvelope<JsonObject>

    @GET("v1/personal/setups")
    suspend fun getSetups(): SuccessEnvelope<JsonObject>

    @GET("v1/financial-accounts")
    suspend fun getAccounts(): SuccessEnvelope<JsonElement>

    @GET("v1/finance/expense-categories")
    suspend fun getExpenseCategories(): SuccessEnvelope<JsonObject>

    @POST("v1/personal/expense-categories")
    suspend fun postExpenseCategory(
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/personal/expense-subcategories")
    suspend fun postExpenseSubcategory(
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/personal/expenses")
    suspend fun postExpense(
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/financial-accounts")
    suspend fun postAccount(
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/income")
    suspend fun postIncome(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/movements")
    suspend fun postMovement(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/observations")
    suspend fun postObservation(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/personal/setups/{systemCode}/activate")
    suspend fun activateSetup(
        @Path("systemCode") systemCode: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @PATCH("v1/personal/expenses/{expenseId}")
    suspend fun patchExpense(
        @Path("expenseId") expenseId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/personal/expenses/{expenseId}/refund")
    suspend fun refundExpense(
        @Path("expenseId") expenseId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/personal/expenses/{expenseId}/void")
    suspend fun voidExpense(
        @Path("expenseId") expenseId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/lifestyle-activities")
    suspend fun postLifestyle(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/relationship-activities")
    suspend fun postRelationship(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/future-items")
    suspend fun postFutureItem(
        @Path("momentId") momentId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/moments/{momentId}/goals")
    suspend fun postGoal(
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

    @GET("v1/personal/budgets")
    suspend fun getBudgets(): SuccessEnvelope<JsonElement>

    @POST("v1/personal/budgets")
    suspend fun postBudget(
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @PATCH("v1/personal/budgets/{budgetId}")
    suspend fun patchBudget(
        @Path("budgetId") budgetId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/personal/bills")
    suspend fun getBills(): SuccessEnvelope<JsonElement>

    @POST("v1/personal/bills")
    suspend fun postBill(
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @PATCH("v1/personal/bills/{billId}")
    suspend fun patchBill(
        @Path("billId") billId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @POST("v1/personal/bills/{billId}/mark-paid")
    suspend fun markBillPaid(
        @Path("billId") billId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>

    @GET("v1/personal/goals")
    suspend fun getGoals(): SuccessEnvelope<JsonElement>

    @PATCH("v1/personal/goals/{goalId}")
    suspend fun patchGoal(
        @Path("goalId") goalId: String,
        @Header("Idempotency-Key") idempotencyKey: String,
        @Body body: JsonObject,
    ): SuccessEnvelope<JsonObject>
}
