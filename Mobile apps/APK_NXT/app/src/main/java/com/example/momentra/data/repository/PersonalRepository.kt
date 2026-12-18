package com.example.momentra.data.repository

import com.example.momentra.data.api.ApiClient
import com.example.momentra.ui.money.formatGroupedAmount
import com.example.momentra.ui.personal.PersonalActivityRow
import com.example.momentra.ui.personal.PersonalCategory
import com.example.momentra.ui.personal.PersonalSubcategory
import com.example.momentra.ui.personal.PersonalTaxonomy
import com.example.momentra.ui.personal.accountUuidOk
import com.google.gson.JsonArray
import com.google.gson.JsonElement
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import retrofit2.HttpException
import android.util.Log
import java.io.IOException
import java.util.UUID
import kotlin.coroutines.cancellation.CancellationException

data class PersonalAccount(
    val id: String,
    val name: String,
    val type: String,
    val currency: String,
    val balanceLabel: String? = null,
)

data class PersonalMomentCard(
    val id: String,
    val title: String,
    val status: String,
    val typeCode: String,
    val progressPercent: Int? = null,
)

data class PersonalPlanningRecord(
    val id: String,
    val title: String,
    val amountLabel: String,
    val detail: String,
    val status: String,
)

data class PersonalPulseSnapshot(
    val attentionCount: Int,
    val activeMomentCount: Int,
    val recoveryScore: String?,
    val moodState: String?,
    val projectionVersion: Int,
    val spendLabel: String,
    val remainingLabel: String,
    val moneyHint: String,
    val workoutMinutes: Int,
    val sleepMinutes: Int?,
    val comingUpTitle: String,
    val comingUpDate: String,
    val journeys: List<PersonalMomentCard>,
    val todayActivity: List<String>,
    val cold: Boolean,
    val loadError: String? = null,
)

data class PersonalLoadBundle(
    val pulse: PersonalPulseSnapshot,
    val activity: List<PersonalActivityRow>,
    val accounts: List<PersonalAccount>,
    val categories: List<PersonalCategory>,
    val life: JsonObject?,
    val memory: JsonObject?,
    val moments: List<PersonalMomentCard>,
    val setupMomentId: String?,
    val attentionItems: List<String>,
    val errors: List<String>,
    val budgets: List<PersonalPlanningRecord> = emptyList(),
    val bills: List<PersonalPlanningRecord> = emptyList(),
    val goals: List<PersonalPlanningRecord> = emptyList(),
    val futureMomentId: String? = null,
    val planningUnavailable: Boolean = false,
)

sealed class PersonalWriteResult {
    data class Confirmed(val resourceId: String, val raw: JsonObject) : PersonalWriteResult()
    data class Failed(val message: String, val recoverable: Boolean) : PersonalWriteResult()
}

class PersonalRepository {
    suspend fun load(): PersonalLoadBundle = withContext(Dispatchers.IO) {
        coroutineScope {
            val errors = mutableListOf<String>()
            suspend fun <T> safe(label: String, block: suspend () -> T): T? = try {
                block()
            } catch (e: CancellationException) {
                throw e
            } catch (e: HttpException) {
                val raw = "$label HTTP ${e.code()}"
                Log.w("MomentraPersonal", raw, e)
                errors += raw
                null
            } catch (e: IOException) {
                val raw = "$label offline"
                Log.w("MomentraPersonal", raw, e)
                errors += raw
                null
            } catch (e: Exception) {
                val raw = "$label ${e.message ?: "unavailable"}"
                Log.w("MomentraPersonal", raw, e)
                errors += raw
                null
            }

            val pulseJob = async { safe("pulse") { ApiClient.personalApi.getPulse().data } }
            val activityJob = async { safe("activity") { ApiClient.personalApi.getActivity(limit = 100).data } }
            val accountsJob = async { safe("accounts") { ApiClient.personalApi.getAccounts().data } }
            val catsJob = async { safe("categories") { ApiClient.personalApi.getExpenseCategories().data } }
            val lifeJob = async { safe("life") { ApiClient.personalApi.getLife().data } }
            val memoryJob = async { safe("memory") { ApiClient.personalApi.getMemory().data } }
            val momentsJob = async { safe("moments") { ApiClient.personalApi.getMoments().data } }
            val expJob = async { safe("experience") { ApiClient.personalApi.getExperience().data } }
            val attJob = async { safe("attention") { ApiClient.personalApi.getAttention().data } }
            val budgetsJob = async { safe("budgets") { ApiClient.personalApi.getBudgets().data } }
            val billsJob = async { safe("bills") { ApiClient.personalApi.getBills().data } }
            val goalsJob = async { safe("goals") { ApiClient.personalApi.getGoals().data } }

            val pulseJson = pulseJob.await()
            val activityJson = activityJob.await()
            val accounts = parseAccounts(accountsJob.await())
            // Live expense POST requires P1–P8. GET /v1/finance/expense-categories returns FOOD-* labels.
            val apiCats = parseCategories(catsJob.await())
            val categories = if (apiCats.any { it.code.matches(Regex("^P[1-8]$")) }) apiCats else PersonalTaxonomy.productionLife
            val moments = parseMoments(momentsJob.await())
            val activity = parseActivity(activityJson)
            val experience = expJob.await()
            val budgets = parsePlanning(budgetsJob.await(), "budgetId", "name", "remainingAmount")
            val bills = parsePlanning(billsJob.await(), "billId", "title", "amount")
            val goals = parsePlanning(goalsJob.await(), "goalId", "title", "targetAmount", preferProgressDetail = true)
            val planningUnavailable = errors.any { it.startsWith("budgets ") || it.startsWith("bills ") || it.startsWith("goals ") }
            val pulse = mapPulse(pulseJson, experience, moments, activity, errors.firstOrNull(), budgets, planningUnavailable)
            PersonalLoadBundle(
                pulse = pulse,
                activity = activity,
                accounts = accounts,
                categories = categories,
                life = lifeJob.await(),
                memory = memoryJob.await(),
                moments = moments,
                setupMomentId = moments.firstOrNull()?.id,
                attentionItems = parseAttention(attJob.await()),
                errors = errors,
                budgets = budgets,
                bills = bills,
                goals = goals,
                futureMomentId = moments.firstOrNull { it.typeCode.startsWith("FUTURE_") }?.id,
                planningUnavailable = planningUnavailable,
            )
        }
    }

    suspend fun createExpense(
        amount: String,
        currency: String,
        description: String,
        area: String,
        subcategory: String,
        effectiveAt: String,
        paymentSource: String?,
        note: String?,
        idempotencyKey: String,
        accountId: String? = null,
    ): PersonalWriteResult = withContext(Dispatchers.IO) {
        val selectedAccountId = accountId.orEmpty()
        if (!accountUuidOk(selectedAccountId)) {
            return@withContext PersonalWriteResult.Failed("Select an account before saving this expense.", false)
        }
        val body = JsonObject().apply {
            addProperty("amount", amount)
            addProperty("currencyCode", currency.uppercase())
            if (description.isNotBlank()) addProperty("merchantName", description.take(500))
            addProperty("lifeAreaCode", area)
            addProperty("lifeSubcategoryCode", subcategory)
            addProperty("effectiveAt", effectiveAt)
            addProperty("origin", "QUICK_ADD")
            addProperty("classificationSource", "manual")
            if (!paymentSource.isNullOrBlank()) addProperty("paymentSource", paymentSource.take(80))
            addProperty("financialAccountId", selectedAccountId)
            if (!note.isNullOrBlank()) addProperty("note", note.take(2000))
        }
        post("expense") { ApiClient.personalApi.postExpense(idempotencyKey, body).data }
    }

    suspend fun createAccount(
        name: String,
        type: String,
        currency: String,
        idempotencyKey: String,
    ): PersonalWriteResult = withContext(Dispatchers.IO) {
        val body = JsonObject().apply {
            addProperty("accountName", name)
            addProperty("accountType", type)
            addProperty("currencyCode", currency.uppercase())
        }
        post("account") { ApiClient.personalApi.postAccount(idempotencyKey, body).data }
    }

    suspend fun createIncome(
        momentId: String,
        amount: String,
        currency: String,
        description: String,
        accountId: String?,
        idempotencyKey: String,
    ): PersonalWriteResult = withContext(Dispatchers.IO) {
        val selectedAccountId = accountId.orEmpty()
        if (!accountUuidOk(selectedAccountId)) {
            return@withContext PersonalWriteResult.Failed("Select an account before saving this income.", false)
        }
        val body = JsonObject().apply {
            addProperty("amount", amount)
            addProperty("currencyCode", currency.uppercase())
            if (description.isNotBlank()) addProperty("description", description.take(500))
            addProperty("financialAccountId", selectedAccountId)
        }
        post("income") { ApiClient.personalApi.postIncome(momentId, idempotencyKey, body).data }
    }

    suspend fun createMovement(
        momentId: String,
        type: String,
        amount: String,
        currency: String,
        accountId: String?,
        description: String,
        idempotencyKey: String,
    ): PersonalWriteResult = withContext(Dispatchers.IO) {
        val selectedAccountId = accountId.orEmpty()
        if (!accountUuidOk(selectedAccountId)) {
            return@withContext PersonalWriteResult.Failed("Select an account before saving this movement.", false)
        }
        val body = JsonObject().apply {
            addProperty("movementType", type)
            addProperty("amount", amount)
            addProperty("currencyCode", currency.uppercase())
            addProperty("accountId", selectedAccountId)
            if (description.isNotBlank()) addProperty("description", description.take(2000))
        }
        post("movement") { ApiClient.personalApi.postMovement(momentId, idempotencyKey, body).data }
    }

    suspend fun createObservation(
        momentId: String,
        observationType: String,
        activityTypeCode: String?,
        durationMinutes: Int?,
        feelingStateCode: String?,
        note: String?,
        idempotencyKey: String,
    ): PersonalWriteResult = withContext(Dispatchers.IO) {
        val body = JsonObject().apply {
            addProperty("observationType", observationType)
            if (!activityTypeCode.isNullOrBlank()) addProperty("activityTypeCode", activityTypeCode)
            if (durationMinutes != null) addProperty("durationMinutes", durationMinutes)
            if (!feelingStateCode.isNullOrBlank()) addProperty("feelingStateCode", feelingStateCode)
            if (!note.isNullOrBlank()) {
                addProperty("note", note.take(2000))
                addProperty("textValue", note.take(2000))
            }
        }
        post("observation") { ApiClient.personalApi.postObservation(momentId, idempotencyKey, body).data }
    }

    suspend fun activateSetup(systemCode: String, title: String, idempotencyKey: String): PersonalWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply {
                addProperty("title", title)
                addProperty("timezone", "UTC")
            }
            post("setup") { ApiClient.personalApi.activateSetup(systemCode, idempotencyKey, body).data }
        }

    suspend fun voidExpense(expenseId: String, idempotencyKey: String): PersonalWriteResult = withContext(Dispatchers.IO) {
        post("void") { ApiClient.personalApi.voidExpense(expenseId, idempotencyKey, JsonObject()).data }
    }

    suspend fun refundExpense(expenseId: String, amount: String?, idempotencyKey: String): PersonalWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply {
                if (!amount.isNullOrBlank()) addProperty("amount", amount)
            }
            post("refund") { ApiClient.personalApi.refundExpense(expenseId, idempotencyKey, body).data }
        }

    suspend fun patchExpense(
        expenseId: String,
        area: String,
        subcategory: String,
        description: String?,
        note: String?,
        idempotencyKey: String,
    ): PersonalWriteResult = withContext(Dispatchers.IO) {
        val body = JsonObject().apply {
            addProperty("lifeAreaCode", area)
            addProperty("lifeSubcategoryCode", subcategory)
            if (!description.isNullOrBlank()) addProperty("merchantName", description.take(500))
            if (!note.isNullOrBlank()) addProperty("note", note.take(2000))
        }
        post("correct") { ApiClient.personalApi.patchExpense(expenseId, idempotencyKey, body).data }
    }

    suspend fun createLifestyle(momentId: String, title: String, note: String?, occurredAt: String, idempotencyKey: String): PersonalWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply {
                addProperty("lifestyleContext", "EXPERIENCE")
                addProperty("title", title.ifBlank { "Experience" }.take(500))
                if (!note.isNullOrBlank()) addProperty("description", note.take(5000))
                addProperty("occurredAt", occurredAt)
            }
            post("lifestyle") { ApiClient.personalApi.postLifestyle(momentId, idempotencyKey, body).data }
        }

    suspend fun createRelationship(momentId: String, displayName: String, note: String?, occurredAt: String, idempotencyKey: String): PersonalWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply {
                addProperty("activityKind", "CONNECTION")
                addProperty("displayName", displayName.ifBlank { "Connection" }.take(200))
                if (!note.isNullOrBlank()) addProperty("note", note.take(2000))
                addProperty("occurredAt", occurredAt)
            }
            post("relationship") { ApiClient.personalApi.postRelationship(momentId, idempotencyKey, body).data }
        }

    suspend fun createFutureItem(
        momentId: String,
        kind: String,
        title: String,
        note: String?,
        idempotencyKey: String,
        targetDate: String? = null,
    ): PersonalWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply {
                addProperty("kind", kind)
                addProperty("title", title.ifBlank { kind }.take(500))
                if (!note.isNullOrBlank()) addProperty("description", note.take(5000))
                if (!targetDate.isNullOrBlank()) addProperty("targetDate", targetDate)
            }
            post("future") { ApiClient.personalApi.postFutureItem(momentId, idempotencyKey, body).data }
        }

    suspend fun createGoal(
        momentId: String,
        title: String,
        note: String?,
        idempotencyKey: String,
        targetAt: String? = null,
        targetAmount: String? = null,
        currencyCode: String = "INR",
    ): PersonalWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply {
                addProperty("title", title.ifBlank { "Goal" }.take(500))
                if (!note.isNullOrBlank()) addProperty("description", note.take(5000))
                if (!targetAt.isNullOrBlank()) addProperty("targetAt", targetAt)
                if (!targetAmount.isNullOrBlank()) {
                    addProperty("targetAmount", targetAmount)
                    addProperty("currencyCode", currencyCode.uppercase())
                }
            }
            post("goal") { ApiClient.personalApi.postGoal(momentId, idempotencyKey, body).data }
        }

    suspend fun createBudget(name: String, amount: String, currency: String, periodStart: String?, periodEnd: String?, idempotencyKey: String): PersonalWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply {
                addProperty("name", name.ifBlank { "Spending plan" }.take(200))
                addProperty("amount", amount)
                addProperty("currencyCode", currency.uppercase())
                if (!periodStart.isNullOrBlank()) addProperty("periodStart", periodStart)
                if (!periodEnd.isNullOrBlank()) addProperty("periodEnd", periodEnd)
            }
            post("budget") { ApiClient.personalApi.postBudget(idempotencyKey, body).data }
        }

    suspend fun archiveBudget(budgetId: String, idempotencyKey: String): PersonalWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply { addProperty("status", "ARCHIVED") }
            post("budget") { ApiClient.personalApi.patchBudget(budgetId, idempotencyKey, body).data }
        }

    suspend fun payBill(
        momentId: String,
        title: String,
        amount: String,
        currency: String,
        accountId: String,
        dueAt: String?,
        idempotencyKey: String,
        existingBillId: String? = null,
    ): PersonalWriteResult = withContext(Dispatchers.IO) {
        if (!accountUuidOk(accountId)) {
            return@withContext PersonalWriteResult.Failed("Select an account before paying this bill.", false)
        }
        val billId = if (!existingBillId.isNullOrBlank()) {
            existingBillId
        } else {
            val created = post("bill") {
                val body = JsonObject().apply {
                    addProperty("momentId", momentId)
                    addProperty("title", title.ifBlank { "Bill" }.take(500))
                    addProperty("amount", amount)
                    addProperty("currencyCode", currency.uppercase())
                    addProperty("financialAccountId", accountId)
                    if (!dueAt.isNullOrBlank()) addProperty("dueAt", dueAt)
                }
                ApiClient.personalApi.postBill(idempotencyKey, body).data
            }
            if (created is PersonalWriteResult.Failed) return@withContext created
            (created as PersonalWriteResult.Confirmed).resourceId
        }
        val paid = post("bill-pay") {
            val body = JsonObject().apply { addProperty("financialAccountId", accountId) }
            ApiClient.personalApi.markBillPaid(billId, "$idempotencyKey-pay", body).data
        }
        if (paid is PersonalWriteResult.Failed) {
            PersonalWriteResult.Failed("${paid.message} Bill $billId remains unpaid.", paid.recoverable)
        } else {
            paid
        }
    }

    suspend fun patchBudget(budgetId: String, name: String, amount: String, idempotencyKey: String): PersonalWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply {
                if (name.isNotBlank()) addProperty("name", name.take(200))
                if (amount.isNotBlank()) addProperty("amount", amount)
            }
            post("budget") { ApiClient.personalApi.patchBudget(budgetId, idempotencyKey, body).data }
        }

    suspend fun patchBill(billId: String, title: String, amount: String, dueAt: String?, idempotencyKey: String): PersonalWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply {
                if (title.isNotBlank()) addProperty("title", title.take(500))
                if (amount.isNotBlank()) addProperty("amount", amount)
                if (!dueAt.isNullOrBlank()) addProperty("dueAt", dueAt)
            }
            post("bill") { ApiClient.personalApi.patchBill(billId, idempotencyKey, body).data }
        }

    suspend fun patchGoal(
        goalId: String,
        title: String,
        targetAt: String?,
        targetAmount: String?,
        idempotencyKey: String,
        currencyCode: String = "INR",
        status: String? = null,
    ): PersonalWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply {
                if (title.isNotBlank()) addProperty("title", title.take(500))
                if (!targetAt.isNullOrBlank()) addProperty("targetAt", targetAt)
                if (!targetAmount.isNullOrBlank()) {
                    addProperty("targetAmount", targetAmount)
                    addProperty("currencyCode", currencyCode.uppercase())
                }
                if (!status.isNullOrBlank()) addProperty("status", status)
            }
            post("goal") { ApiClient.personalApi.patchGoal(goalId, idempotencyKey, body).data }
        }

    suspend fun completeGoal(goalId: String, idempotencyKey: String): PersonalWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply { addProperty("status", "COMPLETED") }
            post("goal") { ApiClient.personalApi.patchGoal(goalId, idempotencyKey, body).data }
        }

    suspend fun ensureFutureMoment(existingId: String?, title: String, idempotencyKey: String): PersonalWriteResult =
        withContext(Dispatchers.IO) {
            if (!existingId.isNullOrBlank()) {
                return@withContext PersonalWriteResult.Confirmed(existingId, JsonObject())
            }
            when (val created = activateSetup("FUTURE_BUILDING", title.ifBlank { "Goal" }, idempotencyKey)) {
                is PersonalWriteResult.Confirmed -> {
                    val momentId = created.raw.str("momentId")
                    if (momentId.isNullOrBlank()) {
                        PersonalWriteResult.Failed("Future setup did not return a moment id.", true)
                    } else {
                        PersonalWriteResult.Confirmed(momentId, created.raw)
                    }
                }
                is PersonalWriteResult.Failed -> created
            }
        }

    suspend fun createBill(
        momentId: String,
        title: String,
        amount: String,
        currency: String,
        dueAt: String?,
        accountId: String?,
        idempotencyKey: String,
    ): PersonalWriteResult = withContext(Dispatchers.IO) {
        val body = JsonObject().apply {
            addProperty("momentId", momentId)
            addProperty("title", title.ifBlank { "Bill" }.take(500))
            addProperty("amount", amount)
            addProperty("currencyCode", currency.uppercase())
            if (!dueAt.isNullOrBlank()) addProperty("dueAt", dueAt)
            if (!accountId.isNullOrBlank() && accountUuidOk(accountId)) addProperty("financialAccountId", accountId)
        }
        post("bill") { ApiClient.personalApi.postBill(idempotencyKey, body).data }
    }

    suspend fun cancelBill(billId: String, idempotencyKey: String): PersonalWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply { addProperty("status", "CANCELLED") }
            post("bill") { ApiClient.personalApi.patchBill(billId, idempotencyKey, body).data }
        }

    suspend fun archiveGoal(goalId: String, idempotencyKey: String): PersonalWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply { addProperty("status", "ARCHIVED") }
            post("goal") { ApiClient.personalApi.patchGoal(goalId, idempotencyKey, body).data }
        }

    suspend fun createMilestone(momentId: String, title: String, idempotencyKey: String): PersonalWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply { addProperty("title", title.ifBlank { "Milestone" }.take(500)) }
            post("milestone") { ApiClient.personalApi.postMilestone(momentId, idempotencyKey, body).data }
        }

    fun newIdempotencyKey(): String = UUID.randomUUID().toString()

    private suspend fun post(label: String, block: suspend () -> JsonObject): PersonalWriteResult = try {
        val data = block()
            val id = data.str("expenseId")
            ?: data.str("paymentExpenseId")
            ?: data.str("billId")
            ?: data.str("financialAccountId")
            ?: data.str("incomeId")
            ?: data.str("movementId")
            ?: data.str("observationId")
            ?: data.str("setupId")
            ?: data.str("momentId")
            ?: data.str("activityId")
            ?: data.str("itemId")
            ?: data.str("goalId")
            ?: data.str("milestoneId")
            ?: data.str("budgetId")
        if (id.isNullOrBlank()) {
            PersonalWriteResult.Failed("$label response missing resource id — not treated as saved", true)
        } else {
            PersonalWriteResult.Confirmed(id, data)
        }
    } catch (e: HttpException) {
        val raw = e.response()?.errorBody()?.string().orEmpty()
        val message = runCatching {
            JsonParser.parseString(raw).asJsonObject.get("message")?.asString
        }.getOrNull()
        val fallback = "$label HTTP ${e.code()}"
        if (message.isNullOrBlank()) Log.w("MomentraPersonal", fallback, e)
        PersonalWriteResult.Failed(message?.takeIf { it.isNotBlank() } ?: fallback, e.code() >= 500 || e.code() == 429)
    } catch (e: CancellationException) {
        throw e
    } catch (e: IOException) {
        PersonalWriteResult.Failed("$label could not reach the API", true)
    } catch (e: Exception) {
        PersonalWriteResult.Failed(e.message ?: "$label failed", true)
    }

    private fun parsePlanning(
        data: JsonElement?,
        idKey: String,
        titleKey: String,
        amountKey: String,
        preferProgressDetail: Boolean = false,
    ): List<PersonalPlanningRecord> {
        val array = when {
            data == null || data.isJsonNull -> return emptyList()
            data.isJsonArray -> data.asJsonArray
            data.isJsonObject && data.asJsonObject.get("items")?.isJsonArray == true -> data.asJsonObject.getAsJsonArray("items")
            else -> return emptyList()
        }
        return array.mapNotNull { el ->
            if (!el.isJsonObject) return@mapNotNull null
            val o = el.asJsonObject
            val id = o.str(idKey) ?: return@mapNotNull null
            val amount = o.str(amountKey)?.let { formatGroupedAmount(it) }
                ?: if (preferProgressDetail) {
                    (o.str("progressPercent") ?: o.int("progressPercent")?.toString())?.let { "$it%" } ?: "—"
                } else {
                    "—"
                }
            val milestoneTotal = o.int("milestoneCount")
            val milestoneDone = o.int("completedMilestoneCount")
            PersonalPlanningRecord(
                id = id,
                title = o.str(titleKey) ?: "Record",
                amountLabel = amount,
                detail = listOfNotNull(
                    o.str("currencyCode"),
                    o.str("status"),
                    if (preferProgressDetail) {
                        (o.str("progressPercent") ?: o.int("progressPercent")?.toString())?.let { "Progress $it%" }
                    } else {
                        null
                    },
                    o.str("dueAt"),
                    o.str("targetDate"),
                    if (preferProgressDetail && milestoneTotal != null) {
                        "Milestones ${milestoneDone ?: 0}/$milestoneTotal"
                    } else {
                        null
                    },
                ).joinToString(" · "),
                status = o.str("status").orEmpty(),
            )
        }
    }

    private fun mapPulse(
        pulse: JsonObject?,
        experience: JsonObject?,
        moments: List<PersonalMomentCard>,
        activity: List<PersonalActivityRow>,
        loadError: String?,
        budgets: List<PersonalPlanningRecord>,
        planningUnavailable: Boolean,
    ): PersonalPulseSnapshot {
        val payload = pulse?.obj("widgetPayload")
        val spend = payload?.obj("lifeOpsSpendByCurrency") ?: payload?.obj("spendByCurrency")
        val currency = spend?.keySet()?.firstOrNull()
        val spendAmt = currency?.let { code ->
            spend.get(code)?.takeIf { !it.isJsonNull && it.isJsonPrimitive }?.asString
        }
        val experiencePulse = experience?.obj("pulse")
        val snapshot = experiencePulse?.obj("snapshot")
        val todayTotal = snapshot?.get("total")?.takeIf { !it.isJsonNull && it.isJsonPrimitive }?.asString
        val moneyLabel = when {
            !todayTotal.isNullOrBlank() -> formatGroupedAmount(todayTotal)
            !spendAmt.isNullOrBlank() -> formatGroupedAmount(spendAmt)
            else -> "—"
        }
        val planningBudgets = payload?.arr("planningBudgets")
            ?.mapNotNull { el -> el.takeIf { it.isJsonObject }?.asJsonObject }
            .orEmpty()
        val preferredBudget = planningBudgets.firstOrNull { row ->
            val status = row.str("status").orEmpty()
            status.isBlank() || status.equals("ACTIVE", true)
        }?.let { active ->
            currency?.let { code ->
                planningBudgets.firstOrNull { row ->
                    (row.str("status").isNullOrBlank() || row.str("status").equals("ACTIVE", true)) &&
                        row.str("currencyCode").equals(code, true)
                }
            } ?: active
        } ?: planningBudgets.firstOrNull()
        val remainingFromPulse = preferredBudget?.str("remainingAmount")
        val remainingLabel = when {
            planningUnavailable && remainingFromPulse == null && budgets.isEmpty() -> "—"
            remainingFromPulse != null -> formatGroupedAmount(remainingFromPulse)
            budgets.firstOrNull { it.status.isBlank() || it.status.equals("ACTIVE", true) }?.amountLabel != null ->
                budgets.first { it.status.isBlank() || it.status.equals("ACTIVE", true) }.amountLabel
            budgets.firstOrNull()?.amountLabel != null -> budgets.first().amountLabel
            else -> "—"
        }
        val hint = when {
            planningUnavailable && remainingFromPulse == null && budgets.isEmpty() ->
                "Room in your spending plan"
            remainingLabel != "—" -> "Room in your spending plan · $remainingLabel remaining"
            moneyLabel == "—" -> "Room in your spending plan — no recorded spend yet"
            else -> "Room in your spending plan"
        }
        val recovery = pulse?.str("recoveryScore")
        val sleep = PersonalPulseMapper.sleepMinutesToday(activity)
        val coming = PersonalPulseMapper.comingUp(activity)
        val today = PersonalPulseMapper.todayActivity(activity)
        return PersonalPulseSnapshot(
            attentionCount = pulse?.int("attentionCount") ?: 0,
            activeMomentCount = pulse?.int("activeMomentCount") ?: moments.size,
            recoveryScore = recovery,
            moodState = pulse?.str("moodState"),
            projectionVersion = pulse?.int("projectionVersion") ?: 0,
            spendLabel = moneyLabel,
            remainingLabel = remainingLabel,
            moneyHint = hint,
            workoutMinutes = PersonalPulseMapper.workoutMinutesToday(activity),
            sleepMinutes = sleep,
            comingUpTitle = coming.first,
            comingUpDate = coming.second,
            journeys = moments.take(2),
            todayActivity = today,
            cold = (pulse?.int("projectionVersion") ?: 0) == 0 && activity.isEmpty(),
            loadError = loadError?.let { com.example.momentra.ui.personal.personalUserFacingError(it) },
        )
    }

    private fun parseActivity(data: JsonObject?): List<PersonalActivityRow> {
        val items = data.items()
        return items.mapIndexedNotNull { idx, el ->
            val o = el.asObj() ?: return@mapIndexedNotNull null
            val payload = o.obj("activityPayload")
            PersonalActivityRow(
                id = o.str("recentActivityId") ?: o.str("id") ?: "row-$idx",
                activityCode = o.str("activityCode") ?: "",
                title = o.str("title") ?: "Activity",
                occurredAt = o.str("occurredAt") ?: "",
                typeLabel = payload?.str("type") ?: o.str("activityCode") ?: "Record",
                amountLabel = payload?.get("amount")?.takeIf { !it.isJsonNull && it.isJsonPrimitive }?.asString?.let { formatGroupedAmount(it) },
                payload = payload?.entrySet()?.associate { it.key to (it.value?.asStringSafe() ?: "") } ?: emptyMap(),
            )
        }
    }

    private fun parseAccounts(data: JsonElement?): List<PersonalAccount> {
        if (data == null || data.isJsonNull) return emptyList()
        val arr = when {
            data.isJsonArray -> data.asJsonArray
            data.isJsonObject && data.asJsonObject.get("items")?.isJsonArray == true -> data.asJsonObject.getAsJsonArray("items")
            data.isJsonObject && data.asJsonObject.get("accounts")?.isJsonArray == true -> data.asJsonObject.getAsJsonArray("accounts")
            else -> return emptyList()
        }
        return arr.mapNotNull { el ->
            val o = el.asObj() ?: return@mapNotNull null
            val balance = o.str("currentBalance")
                ?: o.str("balance")
                ?: o.str("availableBalance")
                ?: o.str("recordedBalance")
            PersonalAccount(
                id = o.str("financialAccountId") ?: return@mapNotNull null,
                name = o.str("accountName") ?: "Account",
                type = o.str("accountType") ?: "OTHER",
                currency = o.str("currencyCode") ?: "INR",
                balanceLabel = balance?.let { formatGroupedAmount(it) },
            )
        }
    }

    private fun parseCategories(data: JsonObject?): List<PersonalCategory> {
        val cats = data?.get("categories")?.takeIf { it.isJsonArray }?.asJsonArray ?: return emptyList()
        return cats.mapNotNull { el ->
            val o = el.asObj() ?: return@mapNotNull null
            val code = o.str("categoryCode") ?: return@mapNotNull null
            val label = o.str("label") ?: code
            val subs = o.get("subcategories")?.takeIf { it.isJsonArray }?.asJsonArray?.mapNotNull { s ->
                val so = s.asObj() ?: return@mapNotNull null
                PersonalSubcategory(
                    code = so.str("subcategoryCode") ?: return@mapNotNull null,
                    label = so.str("label") ?: so.str("subcategoryCode").orEmpty(),
                    areaCode = code,
                )
            } ?: emptyList()
            PersonalCategory(code, label, subs)
        }
    }

    private fun parseMoments(data: JsonObject?): List<PersonalMomentCard> =
        data.items().mapNotNull { el ->
            val o = el.asObj() ?: return@mapNotNull null
            val progress = o.int("progressPercent")
                ?: o.obj("progress")?.int("percent")
                ?: o.str("progress")?.toDoubleOrNull()?.toInt()
            PersonalMomentCard(
                id = o.str("momentId") ?: return@mapNotNull null,
                title = o.str("title") ?: "Moment",
                status = o.str("status") ?: "",
                typeCode = o.str("momentTypeCode") ?: "",
                progressPercent = progress?.coerceIn(0, 100),
            )
        }

    private fun parseAttention(data: JsonObject?): List<String> =
        data.items().mapNotNull { it.asObj()?.str("title") ?: it.asObj()?.str("message") }
}

private fun JsonObject?.items(): List<JsonElement> {
    val obj = this ?: return emptyList()
    val arr: JsonArray = when {
        obj.get("items")?.isJsonArray == true -> obj.getAsJsonArray("items")
        else -> return emptyList()
    }
    return arr.toList()
}

private fun JsonElement?.asObj(): JsonObject? = this?.takeIf { it.isJsonObject }?.asJsonObject

private fun JsonObject.str(key: String): String? =
    get(key)?.takeIf { !it.isJsonNull }?.let { runCatching { it.asString }.getOrNull() }

private fun JsonObject.int(key: String): Int? =
    get(key)?.takeIf { !it.isJsonNull }?.let { runCatching { it.asInt }.getOrNull() }

private fun JsonObject.obj(key: String): JsonObject? = get(key)?.asObj()

private fun JsonObject.arr(key: String): JsonArray? =
    get(key)?.takeIf { it.isJsonArray }?.asJsonArray

private fun JsonElement.asStringSafe(): String = runCatching { asString }.getOrElse { toString() }
