package com.example.momentra.data.repository

import com.example.momentra.data.api.ApiClient
import com.example.momentra.ui.group.GroupRoles
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import retrofit2.HttpException
import java.io.IOException
import java.util.UUID
import kotlin.coroutines.cancellation.CancellationException

data class GroupMomentCard(
    val id: String,
    val title: String,
    val status: String,
    val typeCode: String,
    val family: String,
    val participantCount: Int,
) {
    val isTrip: Boolean
        get() = typeCode.equals("TRIP", true)
    val isWedding: Boolean
        get() = typeCode.equals("WEDDING", true)
}

data class GroupNamedRow(
    val id: String,
    val title: String,
    val subtitle: String,
    val status: String = "",
)

data class GroupBudgetCard(
    val currency: String,
    val amount: String,
    val spent: String,
)

data class GroupWeddingBundle(
    val base: GroupTripBundle = GroupTripBundle(),
    val vendors: List<GroupNamedRow> = emptyList(),
    val records: Map<String, List<GroupNamedRow>> = emptyMap(),
) {
    fun kind(name: String): List<GroupNamedRow> = records[name].orEmpty()
}

data class GroupFamilyBundle(
    val base: GroupTripBundle = GroupTripBundle(),
    val records: Map<String, List<GroupNamedRow>> = emptyMap(),
    val livingRules: List<GroupNamedRow> = emptyList(),
) {
    fun kind(name: String): List<GroupNamedRow> = records[name].orEmpty()
}

data class GroupTripBundle(
    val moments: List<GroupMomentCard> = emptyList(),
    val selected: GroupMomentCard? = null,
    val setup: JsonObject? = null,
    val pulse: JsonObject? = null,
    val life: JsonObject? = null,
    val memory: JsonObject? = null,
    val finance: JsonObject? = null,
    val actions: JsonObject? = null,
    val story: JsonObject? = null,
    val budgets: List<GroupBudgetCard> = emptyList(),
    val participants: List<GroupNamedRow> = emptyList(),
    val planning: List<GroupNamedRow> = emptyList(),
    val packing: List<GroupNamedRow> = emptyList(),
    val bookings: List<GroupNamedRow> = emptyList(),
    val expenses: List<GroupNamedRow> = emptyList(),
    val contributions: List<GroupNamedRow> = emptyList(),
    val settlements: List<GroupNamedRow> = emptyList(),
    val tasks: List<GroupNamedRow> = emptyList(),
    val polls: List<GroupNamedRow> = emptyList(),
    val updates: List<GroupNamedRow> = emptyList(),
    val memories: List<GroupNamedRow> = emptyList(),
    val activity: List<GroupNamedRow> = emptyList(),
    val errors: List<String> = emptyList(),
    val loadError: String? = null,
)

sealed class GroupWriteResult {
    data class Confirmed(val resourceId: String, val raw: JsonObject) : GroupWriteResult()
    data class Failed(val message: String, val recoverable: Boolean) : GroupWriteResult()
}

class GroupRepository {
    fun newIdempotencyKey(): String = UUID.randomUUID().toString()

    suspend fun loadHome(): GroupTripBundle = withContext(Dispatchers.IO) {
        val errors = mutableListOf<String>()
        val me = safe("me", errors) { ApiClient.groupApi.getMe().data }
        val list = safe("moments", errors) { ApiClient.groupApi.listMoments().data }
        val fromList = list.items("items").mapNotNull { it.toMoment() }
        val fromMe = me?.obj("activeMoments")?.arr("group")?.mapNotNull {
            if (it.isJsonObject) it.asJsonObject.toMoment() else null
        }.orEmpty()
        val moments = (fromList + fromMe).distinctBy { it.id }
        GroupTripBundle(moments = moments, errors = errors, loadError = errors.firstOrNull())
    }

    suspend fun loadTrip(momentId: String, moments: List<GroupMomentCard>): GroupTripBundle =
        withContext(Dispatchers.IO) {
            coroutineScope {
                val errors = mutableListOf<String>()
                val setupJob = async { safe("setup", errors) { ApiClient.groupApi.getSetup(momentId).data } }
                val pulseJob = async { safe("pulse", errors) { ApiClient.groupApi.getPulse(momentId).data } }
                val lifeJob = async { safe("life", errors) { ApiClient.groupApi.getLife(momentId).data } }
                val memoryJob = async { safe("memory", errors) { ApiClient.groupApi.getMemory(momentId).data } }
                val financeJob = async { safe("finance", errors) { ApiClient.groupApi.getFinance(momentId).data } }
                val actionsJob = async { safe("actions", errors) { ApiClient.groupApi.getActions(momentId).data } }
                val budgetJob = async { safe("budget", errors) { ApiClient.groupApi.getBudget(momentId).data } }
                val peopleJob = async { safe("participants", errors) { ApiClient.groupApi.getParticipants(momentId).data } }
                val planJob = async { safe("planning", errors) { ApiClient.groupApi.getPlanningItems(momentId).data } }
                val bookJob = async { safe("bookings", errors) { ApiClient.groupApi.getBookings(momentId).data } }
                val expJob = async { safe("expenses", errors) { ApiClient.groupApi.getExpenses(momentId).data } }
                val contribJob = async { safe("contributions", errors) { ApiClient.groupApi.getContributions(momentId).data } }
                val settleJob = async { safe("settlements", errors) { ApiClient.groupApi.getSettlements(momentId).data } }
                val taskJob = async { safe("tasks", errors) { ApiClient.groupApi.getTasks(momentId).data } }
                val pollJob = async { safe("polls", errors) { ApiClient.groupApi.getPolls(momentId).data } }
                val updateJob = async { safe("updates", errors) { ApiClient.groupApi.getUpdates(momentId).data } }
                val memJob = async { safe("memories", errors) { ApiClient.groupApi.getMemories(momentId).data } }
                val actJob = async { safe("activity", errors) { ApiClient.groupApi.getActivity(momentId).data } }
                val storyJob = async { safe("story", errors) { ApiClient.groupApi.getStory(momentId).data } }

                val setup = setupJob.await()
                val budget = budgetJob.await()
                val finance = financeJob.await()
                val planning = planJob.await().items("items").map { row ->
                    GroupNamedRow(
                        id = row.str("planningItemId").orEmpty(),
                        title = row.str("title").orEmpty(),
                        subtitle = listOfNotNull(row.str("categoryCode"), row.str("packingScope"), row.str("dueAt")).joinToString(" · "),
                        status = row.str("status").orEmpty(),
                    )
                }
                GroupTripBundle(
                    moments = moments,
                    selected = moments.firstOrNull { it.id == momentId },
                    setup = setup,
                    pulse = pulseJob.await(),
                    life = lifeJob.await(),
                    memory = memoryJob.await(),
                    finance = finance,
                    actions = actionsJob.await(),
                    story = storyJob.await(),
                    budgets = budget.items("budgets").map { row ->
                        GroupBudgetCard(
                            currency = row.str("budgetCurrencyCode")?.trim().orEmpty(),
                            amount = row.moneyText("budgetAmount") ?: "0",
                            spent = row.moneyText("expenseTotal") ?: "0",
                        )
                    }.ifEmpty {
                        finance?.obj("payload")?.arr("totals")?.mapNotNull { el ->
                            if (!el.isJsonObject) return@mapNotNull null
                            val tot = el.asJsonObject
                            GroupBudgetCard(
                                currency = tot.str("currencyCode")?.trim().orEmpty(),
                                amount = tot.moneyText("budgetTotal") ?: "0",
                                spent = tot.moneyText("expenseTotal") ?: "0",
                            )
                        }.orEmpty()
                    }.ifEmpty {
                        val root = setup?.obj("payload") ?: setup
                        root?.arr("budgets")?.mapNotNull { el ->
                            if (!el.isJsonObject) return@mapNotNull null
                            val row = el.asJsonObject
                            GroupBudgetCard(
                                currency = (row.str("currencyCode") ?: row.str("budgetCurrencyCode")).orEmpty().trim(),
                                amount = row.moneyText("amount") ?: row.moneyText("budgetAmount") ?: "0",
                                spent = finance?.obj("payload")?.arr("totals")
                                    ?.firstOrNull()?.takeIf { it.isJsonObject }?.asJsonObject
                                    ?.moneyText("expenseTotal") ?: "0",
                            )
                        }.orEmpty()
                    },
                    participants = peopleJob.await().items("participants").map { row ->
                        val guest = row.get("isGuest")?.takeIf { it.isJsonPrimitive }?.asBoolean == true
                        val duties = row.arr("duties")?.mapNotNull { el ->
                            if (el.isJsonPrimitive) el.asString else null
                        }.orEmpty().joinToString(" · ")
                        GroupNamedRow(
                            id = row.str("participantId").orEmpty(),
                            title = row.str("displayName") ?: "Traveller",
                            subtitle = listOfNotNull(
                                GroupRoles.displayLabel(row.str("roleCode") ?: row.str("roleLabel"), guest),
                                duties.takeIf { it.isNotBlank() },
                            ).joinToString(" · "),
                            status = row.str("status").orEmpty(),
                        )
                    },
                    planning = planning.filter { it.subtitle.contains("PACK", true).not() && it.subtitle.contains("TRAVEL_ESSENTIALS").not() && it.subtitle.contains("CLOTHING").not() && it.subtitle.contains("DOCUMENTS_MONEY").not() && it.subtitle.contains("MEDICINES_HEALTH").not() },
                    packing = planJob.await().items("items").filter { row ->
                        val cat = row.str("categoryCode").orEmpty().uppercase()
                        row.str("packingScope") != null || cat in setOf("TRAVEL_ESSENTIALS", "CLOTHING", "DOCUMENTS_MONEY", "MEDICINES_HEALTH")
                    }.map { row ->
                        GroupNamedRow(
                            id = row.str("planningItemId").orEmpty(),
                            title = row.str("title").orEmpty(),
                            subtitle = listOfNotNull(row.str("packingScope"), row.str("quantity")?.let { "qty $it" }).joinToString(" · "),
                            status = row.str("status").orEmpty(),
                        )
                    },
                    bookings = bookJob.await().items("items").map {
                        GroupNamedRow(
                            id = it.str("bookingId").orEmpty(),
                            title = it.str("title") ?: "Booking",
                            subtitle = listOfNotNull(it.str("bookingType"), it.str("startAt")).joinToString(" · "),
                            status = it.str("status").orEmpty(),
                        )
                    },
                    expenses = expJob.await().items("items").map {
                        GroupNamedRow(
                            id = it.str("expenseId").orEmpty(),
                            title = it.str("description") ?: "Expense",
                            subtitle = com.example.momentra.ui.money.formatGroupedAmount(it.moneyText("amount")),
                            status = it.str("paidByDisplayName").orEmpty(),
                        )
                    },
                    contributions = contribJob.await().items("items").ifEmpty { contribJob.await().items("contributions") }.map {
                        GroupNamedRow(
                            id = it.str("contributionId").orEmpty(),
                            title = it.str("label") ?: "Contribution",
                            subtitle = com.example.momentra.ui.money.formatGroupedAmount(it.moneyText("amount")),
                            status = it.str("status").orEmpty(),
                        )
                    },
                    settlements = settleJob.await().items("settlements").map {
                        GroupNamedRow(
                            id = it.str("settlementId").orEmpty(),
                            title = "Settlement",
                            subtitle = com.example.momentra.ui.money.formatGroupedAmount(it.moneyText("amount")),
                            status = it.str("status").orEmpty(),
                        )
                    },
                    tasks = taskJob.await().items("tasks").map {
                        GroupNamedRow(
                            id = it.str("taskId").orEmpty(),
                            title = it.str("title").orEmpty(),
                            subtitle = it.str("dueAt").orEmpty(),
                            status = it.str("status").orEmpty(),
                        )
                    },
                    polls = pollJob.await().items("items").ifEmpty { pollJob.await().items("polls") }.map {
                        GroupNamedRow(
                            id = it.str("pollId").orEmpty(),
                            title = it.str("question") ?: it.str("title") ?: "Poll",
                            subtitle = it.str("status").orEmpty(),
                            status = it.str("status").orEmpty(),
                        )
                    },
                    updates = updateJob.await().items("items").ifEmpty { updateJob.await().items("updates") }.map {
                        GroupNamedRow(
                            id = it.str("groupUpdateId") ?: it.str("updateId").orEmpty(),
                            title = it.str("body") ?: it.str("message") ?: "Update",
                            subtitle = it.str("createdAt").orEmpty(),
                        )
                    },
                    memories = memJob.await().items("items").ifEmpty { memJob.await().items("memories") }.map {
                        GroupNamedRow(
                            id = it.str("memoryId").orEmpty(),
                            title = it.str("title").orEmpty(),
                            subtitle = it.str("capturedAt").orEmpty(),
                        )
                    },
                    activity = actJob.await().items("items").map {
                        GroupNamedRow(
                            id = it.str("activityId") ?: it.str("id").orEmpty(),
                            title = it.str("title") ?: it.str("activityCode") ?: "Activity",
                            subtitle = it.str("occurredAt") ?: it.str("createdAt").orEmpty(),
                        )
                    },
                    errors = errors,
                    loadError = errors.firstOrNull(),
                )
            }
        }

    suspend fun createDraftTrip(
        title: String,
        startAt: String,
        endAt: String,
        timezone: String,
        destinationText: String,
        places: List<String>,
        currency: String,
        budgetAmount: String,
        idempotencyKey: String,
    ): GroupWriteResult = withContext(Dispatchers.IO) {
        val body = JsonObject().apply {
            addProperty("domainCode", "GROUP")
            addProperty("momentTypeCode", "TRIP")
            addProperty("title", title)
            addProperty("status", "DRAFT")
            if (startAt.isNotBlank()) addProperty("startAt", startAt)
            if (endAt.isNotBlank()) addProperty("endAt", endAt)
            addProperty("timezone", timezone.ifBlank { "Asia/Kolkata" })
            add(
                "groupSetup",
                JsonObject().apply {
                    addProperty("budgetAmount", budgetAmount.ifBlank { "0" })
                    addProperty("budgetCurrencyCode", currency.ifBlank { "INR" })
                    if (destinationText.isNotBlank()) addProperty("destinationText", destinationText)
                    if (places.isNotEmpty()) {
                        add(
                            "places",
                            JsonArray().apply {
                                places.forEach { label ->
                                    add(JsonObject().apply { addProperty("label", label) })
                                }
                            },
                        )
                    }
                },
            )
        }
        post("trip") { ApiClient.groupApi.createMoment(idempotencyKey, body).data }
    }

    suspend fun activate(momentId: String, idempotencyKey: String): GroupWriteResult =
        withContext(Dispatchers.IO) { post("activate") { ApiClient.groupApi.activateMoment(momentId, idempotencyKey, JsonObject()).data } }

    suspend fun discard(momentId: String, idempotencyKey: String): GroupWriteResult =
        withContext(Dispatchers.IO) { post("discard") { ApiClient.groupApi.discardDraft(momentId, idempotencyKey, JsonObject()).data } }

    suspend fun previewInvite(code: String): Result<JsonObject> = withContext(Dispatchers.IO) {
        runCatching { ApiClient.groupApi.previewInvite(code.trim()).data }
            .recoverCatching { throw it.toGroupError("invite") }
    }

    suspend fun redeemInvite(code: String, idempotencyKey: String): GroupWriteResult =
        withContext(Dispatchers.IO) { post("redeem") { ApiClient.groupApi.redeemInvite(code.trim(), idempotencyKey, JsonObject()).data } }

    suspend fun mintInvite(
        title: String,
        momentId: String?,
        idempotencyKey: String,
        momentTypeCode: String = "TRIP",
    ): GroupWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply {
                addProperty("title", title.ifBlank { if (momentTypeCode == "WEDDING") "Wedding invite" else "Trip invite" })
                addProperty("momentTypeCode", momentTypeCode.ifBlank { "TRIP" })
                if (!momentId.isNullOrBlank()) addProperty("momentId", momentId)
            }
            post("invite") { ApiClient.groupApi.mintInvite(idempotencyKey, body).data }
        }

    suspend fun saveExpense(
        momentId: String,
        amount: String,
        currency: String,
        description: String,
        paidBy: String,
        splitIds: List<String>,
        idempotencyKey: String,
        splitStrategy: String = "EQUAL",
        shareValues: Map<String, String> = emptyMap(),
        categoryCode: String? = null,
        subcategoryCode: String? = null,
        effectiveAt: String? = null,
        paymentMethodCode: String? = null,
        note: String? = null,
    ): GroupWriteResult = withContext(Dispatchers.IO) {
        val body = JsonObject().apply {
            addProperty("amount", amount)
            addProperty("currencyCode", currency)
            if (description.isNotBlank()) addProperty("description", description.take(500))
            addProperty("paidByParticipantId", paidBy)
            addProperty("splitStrategy", splitStrategy)
            add(
                "splitInputs",
                JsonArray().apply {
                    splitIds.forEach { id ->
                        add(JsonObject().apply {
                            addProperty("participantId", id)
                            val raw = shareValues[id].orEmpty()
                            when (splitStrategy) {
                                "EXACT" -> if (raw.isNotBlank()) addProperty("amount", raw)
                                "PERCENTAGE" -> if (raw.isNotBlank()) addProperty("percent", raw)
                                "SHARES" -> addProperty("shares", raw.toDoubleOrNull()?.takeIf { it > 0 } ?: 1.0)
                            }
                        })
                    }
                },
            )
            if (!categoryCode.isNullOrBlank()) addProperty("categoryCode", categoryCode)
            if (!subcategoryCode.isNullOrBlank()) addProperty("subcategoryCode", subcategoryCode)
            if (!effectiveAt.isNullOrBlank()) addProperty("effectiveAt", effectiveAt)
            if (!paymentMethodCode.isNullOrBlank()) addProperty("paymentMethodCode", paymentMethodCode)
            if (!note.isNullOrBlank()) addProperty("note", note.take(2000))
        }
        post("expense") { ApiClient.groupApi.postExpense(momentId, idempotencyKey, body).data }
    }

    suspend fun saveContribution(
        momentId: String,
        amount: String,
        currency: String,
        label: String,
        participantId: String?,
        idempotencyKey: String,
        paymentMethodCode: String? = null,
    ): GroupWriteResult = withContext(Dispatchers.IO) {
        val body = JsonObject().apply {
            addProperty("amount", amount)
            addProperty("currencyCode", currency)
            if (label.isNotBlank()) addProperty("label", label.take(200))
            if (!participantId.isNullOrBlank()) addProperty("participantId", participantId)
            if (!paymentMethodCode.isNullOrBlank()) addProperty("paymentMethodCode", paymentMethodCode)
        }
        post("contribution") { ApiClient.groupApi.postContribution(momentId, idempotencyKey, body).data }
    }

    suspend fun saveSettlement(
        momentId: String,
        payer: String,
        payee: String,
        amount: String,
        currency: String,
        idempotencyKey: String,
    ): GroupWriteResult = withContext(Dispatchers.IO) {
        val body = JsonObject().apply {
            addProperty("payerParticipantId", payer)
            addProperty("payeeParticipantId", payee)
            addProperty("amount", amount)
            addProperty("currencyCode", currency)
        }
        post("settlement") { ApiClient.groupApi.postSettlement(momentId, idempotencyKey, body).data }
    }

    suspend fun patchBudget(momentId: String, amount: String, currency: String, idempotencyKey: String): GroupWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply {
                addProperty("budgetAmount", amount)
                addProperty("budgetCurrencyCode", currency)
            }
            post("budget") { ApiClient.groupApi.patchBudget(momentId, idempotencyKey, body).data }
        }

    suspend fun savePlanning(
        momentId: String,
        title: String,
        categoryCode: String?,
        dueAt: String?,
        location: String?,
        description: String?,
        packingScope: String?,
        assignedParticipantId: String?,
        quantity: Int?,
        idempotencyKey: String,
    ): GroupWriteResult = withContext(Dispatchers.IO) {
        val body = JsonObject().apply {
            addProperty("title", title)
            if (!categoryCode.isNullOrBlank()) addProperty("categoryCode", categoryCode)
            if (!dueAt.isNullOrBlank()) addProperty("dueAt", dueAt)
            if (!location.isNullOrBlank()) addProperty("location", location)
            if (!description.isNullOrBlank()) addProperty("description", description)
            if (!packingScope.isNullOrBlank()) addProperty("packingScope", packingScope)
            if (!assignedParticipantId.isNullOrBlank()) addProperty("assignedParticipantId", assignedParticipantId)
            if (quantity != null) addProperty("quantity", quantity)
        }
        post("planning") { ApiClient.groupApi.postPlanningItem(momentId, idempotencyKey, body).data }
    }

    suspend fun saveBooking(
        momentId: String,
        title: String,
        bookingType: String,
        startAt: String?,
        reference: String?,
        idempotencyKey: String,
        endAt: String? = null,
        amount: String? = null,
        currency: String? = null,
        status: String? = null,
    ): GroupWriteResult = withContext(Dispatchers.IO) {
        val body = JsonObject().apply {
            addProperty("title", title)
            addProperty("bookingType", bookingType)
            if (!startAt.isNullOrBlank()) addProperty("startAt", startAt)
            if (!endAt.isNullOrBlank()) addProperty("endAt", endAt)
            if (!amount.isNullOrBlank()) addProperty("amount", amount)
            if (!currency.isNullOrBlank()) addProperty("currencyCode", currency)
            if (!status.isNullOrBlank()) addProperty("status", status)
            if (!reference.isNullOrBlank()) addProperty("referenceCode", reference)
            addProperty("linkExpense", false)
        }
        post("booking") { ApiClient.groupApi.postBooking(momentId, idempotencyKey, body).data }
    }

    suspend fun patchBooking(
        momentId: String,
        bookingId: String,
        startAt: String?,
        idempotencyKey: String,
    ): GroupWriteResult = withContext(Dispatchers.IO) {
        val body = JsonObject().apply {
            if (!startAt.isNullOrBlank()) addProperty("startAt", startAt)
        }
        post("booking-update") { ApiClient.groupApi.patchBooking(momentId, bookingId, idempotencyKey, body).data }
    }

    suspend fun cancelBooking(momentId: String, bookingId: String, idempotencyKey: String): GroupWriteResult =
        withContext(Dispatchers.IO) {
            post("booking-cancel") { ApiClient.groupApi.deleteBooking(momentId, bookingId, idempotencyKey).data }
        }

    suspend fun loadWedding(momentId: String, moments: List<GroupMomentCard>): GroupWeddingBundle =
        withContext(Dispatchers.IO) {
            val base = loadTrip(momentId, moments)
            val errors = base.errors.toMutableList()
            val vendorsJson = safe("vendors", errors) { ApiClient.groupApi.getVendors(momentId).data }
            val recordsJson = safe("wedding-records", errors) { ApiClient.groupApi.getWeddingRecords(momentId).data }
            val vendors = vendorsJson.items("items").map { row ->
                val contact = row.obj("contactDetails")
                GroupNamedRow(
                    id = row.str("groupVendorId").orEmpty(),
                    title = row.str("vendorName") ?: "Vendor",
                    subtitle = listOfNotNull(row.str("vendorType"), row.str("statusLabel") ?: contact?.str("statusLabel")).joinToString(" · "),
                    status = row.str("statusLabel") ?: contact?.str("statusLabel") ?: row.str("status").orEmpty(),
                )
            }
            val grouped = mutableMapOf<String, MutableList<GroupNamedRow>>()
            recordsJson.items("items").forEach { row ->
                val kind = row.str("kind").orEmpty()
                if (kind.isBlank()) return@forEach
                val payload = row.obj("payload")
                grouped.getOrPut(kind) { mutableListOf() }.add(
                    GroupNamedRow(
                        id = row.str("weddingRecordId").orEmpty(),
                        title = row.str("title") ?: kind,
                        subtitle = listOfNotNull(
                            payload?.str("venue") ?: payload?.str("rsvp") ?: payload?.moneyText("amount")?.let {
                                com.example.momentra.ui.money.formatGroupedAmount(it)
                            },
                            row.str("status"),
                        ).joinToString(" · "),
                        status = row.str("status").orEmpty(),
                    ),
                )
            }
            GroupWeddingBundle(
                base = base.copy(errors = errors, loadError = errors.firstOrNull()),
                vendors = vendors,
                records = grouped,
            )
        }

    suspend fun loadFamily(momentId: String, moments: List<GroupMomentCard>): GroupFamilyBundle =
        withContext(Dispatchers.IO) {
            val base = loadTrip(momentId, moments)
            val errors = base.errors.toMutableList()
            val recordsJson = safeOptional("group-records", errors) { ApiClient.groupApi.getGroupRecords(momentId).data }
            val living = moments.firstOrNull { it.id == momentId }?.typeCode.orEmpty().uppercase()
            val rulesJson = if (living in setOf("FLATMATES", "FAMILY_HOUSEHOLD", "CO_LIVING", "SHARED_LIVING", "SHARED_RENTAL", "COMMUNITY_LIVING")) {
                safeOptional("living-rules", errors) { ApiClient.groupApi.getLivingRules(momentId).data }
            } else null
            val grouped = mutableMapOf<String, MutableList<GroupNamedRow>>()
            recordsJson.items("items").forEach { row ->
                val kind = row.str("kind").orEmpty()
                if (kind.isBlank()) return@forEach
                val payload = row.obj("payload")
                grouped.getOrPut(kind) { mutableListOf() }.add(
                    GroupNamedRow(
                        id = row.str("groupRecordId").orEmpty(),
                        title = row.str("title") ?: kind,
                        subtitle = listOfNotNull(payload?.str("venue"), payload?.moneyText("amount")?.let { formatGroupedAmountSafe(it) }, row.str("status"))
                            .joinToString(" · "),
                        status = row.str("status").orEmpty(),
                    ),
                )
            }
            GroupFamilyBundle(
                base = base.copy(errors = errors, loadError = errors.firstOrNull()),
                records = grouped,
                livingRules = rulesJson.items("items").map {
                    GroupNamedRow(
                        id = it.str("livingRuleId").orEmpty(),
                        title = it.str("title") ?: "Rule",
                        subtitle = it.str("ruleText").orEmpty(),
                        status = it.str("status").orEmpty(),
                    )
                },
            )
        }

    suspend fun createDraftWedding(
        title: String,
        startAt: String,
        endAt: String,
        timezone: String,
        couple: String,
        tradition: String,
        creator: String,
        model: String,
        ownerName: String,
        currency: String,
        budgetAmount: String,
        idempotencyKey: String,
    ): GroupWriteResult = withContext(Dispatchers.IO) {
        val prefs = JsonObject().apply {
            addProperty("couple", couple)
            addProperty("tradition", tradition)
            addProperty("creator", creator)
            addProperty("model", model)
            addProperty("ownerName", ownerName)
        }
        val body = JsonObject().apply {
            addProperty("domainCode", "GROUP")
            addProperty("momentTypeCode", "WEDDING")
            addProperty("title", title)
            addProperty("status", "DRAFT")
            if (startAt.isNotBlank()) addProperty("startAt", startAt)
            if (endAt.isNotBlank()) addProperty("endAt", endAt)
            addProperty("timezone", timezone.ifBlank { "Asia/Kolkata" })
            add(
                "groupSetup",
                JsonObject().apply {
                    addProperty("budgetAmount", budgetAmount.ifBlank { "0" })
                    addProperty("budgetCurrencyCode", currency.ifBlank { "INR" })
                    add("setupPreferences", prefs)
                },
            )
        }
        post("wedding") { ApiClient.groupApi.createMoment(idempotencyKey, body).data }
    }

    suspend fun createDraftMoment(
        title: String,
        typeCode: String,
        startAt: String,
        endAt: String,
        destinationText: String,
        people: String,
        currency: String,
        budgetAmount: String,
        preferences: Map<String, String>,
        idempotencyKey: String,
    ): GroupWriteResult = withContext(Dispatchers.IO) {
        val prefs = JsonObject().apply {
            preferences.forEach { (key, value) -> if (value.isNotBlank()) addProperty(key, value) }
            if (people.isNotBlank()) addProperty("people", people)
        }
        val body = JsonObject().apply {
            addProperty("domainCode", "GROUP")
            addProperty("momentTypeCode", typeCode)
            addProperty("title", title)
            addProperty("status", "DRAFT")
            if (startAt.isNotBlank()) addProperty("startAt", startAt)
            if (endAt.isNotBlank()) addProperty("endAt", endAt)
            addProperty("timezone", "Asia/Kolkata")
            add(
                "groupSetup",
                JsonObject().apply {
                    addProperty("budgetAmount", budgetAmount.ifBlank { "0" })
                    addProperty("budgetCurrencyCode", currency.ifBlank { "INR" })
                    if (destinationText.isNotBlank()) addProperty("destinationText", destinationText)
                    add("setupPreferences", prefs)
                },
            )
        }
        post("group-moment") { ApiClient.groupApi.createMoment(idempotencyKey, body).data }
    }

    suspend fun saveVendor(
        momentId: String,
        vendorName: String,
        vendorType: String?,
        statusLabel: String?,
        quotedPrice: String?,
        notes: String?,
        idempotencyKey: String,
    ): GroupWriteResult = withContext(Dispatchers.IO) {
        val body = JsonObject().apply {
            addProperty("vendorName", vendorName)
            if (!vendorType.isNullOrBlank()) addProperty("vendorType", vendorType)
            if (!statusLabel.isNullOrBlank()) addProperty("statusLabel", statusLabel)
            if (!quotedPrice.isNullOrBlank()) addProperty("quotedPrice", quotedPrice)
            if (!notes.isNullOrBlank()) addProperty("notes", notes)
        }
        post("vendor") { ApiClient.groupApi.postVendor(momentId, idempotencyKey, body).data }
    }

    suspend fun saveWeddingRecord(
        momentId: String,
        kind: String,
        title: String,
        status: String?,
        payload: Map<String, String>,
        idempotencyKey: String,
    ): GroupWriteResult = withContext(Dispatchers.IO) {
        val body = JsonObject().apply {
            addProperty("kind", kind)
            addProperty("title", title)
            if (!status.isNullOrBlank()) addProperty("status", status)
            add(
                "payload",
                JsonObject().apply { payload.forEach { (k, v) -> if (v.isNotBlank()) addProperty(k, v) } },
            )
        }
        post("wedding-record") { ApiClient.groupApi.postWeddingRecord(momentId, idempotencyKey, body).data }
    }

    suspend fun patchWeddingRecord(
        momentId: String,
        weddingRecordId: String,
        title: String?,
        status: String?,
        payload: Map<String, String>,
        idempotencyKey: String,
    ): GroupWriteResult = withContext(Dispatchers.IO) {
        val body = JsonObject().apply {
            if (!title.isNullOrBlank()) addProperty("title", title)
            if (!status.isNullOrBlank()) addProperty("status", status)
            if (payload.isNotEmpty()) {
                add("payload", JsonObject().apply { payload.forEach { (k, v) -> addProperty(k, v) } })
            }
        }
        post("wedding-record-update") {
            ApiClient.groupApi.patchWeddingRecord(momentId, weddingRecordId, idempotencyKey, body).data
        }
    }

    suspend fun deleteWeddingRecord(
        momentId: String,
        weddingRecordId: String,
        idempotencyKey: String,
    ): GroupWriteResult = withContext(Dispatchers.IO) {
        post("wedding-record-delete") {
            ApiClient.groupApi.deleteWeddingRecord(momentId, weddingRecordId, idempotencyKey).data
        }
    }

    suspend fun saveTask(momentId: String, title: String, dueAt: String?, idempotencyKey: String): GroupWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply {
                addProperty("title", title)
                if (!dueAt.isNullOrBlank()) addProperty("dueAt", dueAt)
            }
            post("task") { ApiClient.groupApi.postTask(momentId, idempotencyKey, body).data }
        }

    suspend fun savePoll(
        momentId: String,
        question: String,
        options: List<String>,
        idempotencyKey: String,
        closesAt: String? = null,
    ): GroupWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply {
                addProperty("question", question)
                add("options", JsonArray().apply { options.forEach { add(it) } })
                if (!closesAt.isNullOrBlank()) addProperty("closesAt", closesAt)
            }
            post("poll") { ApiClient.groupApi.postPoll(momentId, idempotencyKey, body).data }
        }

    suspend fun saveUpdate(momentId: String, message: String, idempotencyKey: String): GroupWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply { addProperty("message", message) }
            post("update") { ApiClient.groupApi.postUpdate(momentId, idempotencyKey, body).data }
        }

    suspend fun saveMemory(
        momentId: String,
        title: String,
        memoryType: String,
        idempotencyKey: String,
        capturedAt: String? = null,
    ): GroupWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply {
                addProperty("title", title)
                addProperty("memoryType", memoryType)
                if (!capturedAt.isNullOrBlank()) addProperty("capturedAt", capturedAt)
            }
            post("memory") { ApiClient.groupApi.postMemory(momentId, idempotencyKey, body).data }
        }

    suspend fun saveAttendance(
        momentId: String,
        participantId: String,
        status: String,
        idempotencyKey: String,
    ): GroupWriteResult = withContext(Dispatchers.IO) {
        val body = JsonObject().apply {
            addProperty("participantId", participantId)
            addProperty("attendanceStatus", status)
        }
        post("attendance") { ApiClient.groupApi.postAttendance(momentId, idempotencyKey, body).data }
    }

    suspend fun saveMilestone(momentId: String, title: String, idempotencyKey: String): GroupWriteResult =
        withContext(Dispatchers.IO) {
            post("milestone") {
                ApiClient.groupApi.postMilestone(momentId, idempotencyKey, JsonObject().apply { addProperty("title", title) }).data
            }
        }

    suspend fun addTraveller(momentId: String, displayName: String, roleCode: String, idempotencyKey: String): GroupWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply {
                addProperty("displayName", displayName)
                addProperty("roleCode", roleCode)
            }
            post("participant") { ApiClient.groupApi.postParticipant(momentId, idempotencyKey, body).data }
        }

    suspend fun patchParticipantRole(
        momentId: String,
        participantId: String,
        roleCode: String,
        duties: List<String>,
        idempotencyKey: String,
    ): GroupWriteResult = withContext(Dispatchers.IO) {
        val body = JsonObject().apply {
            addProperty("roleCode", roleCode)
            add("duties", JsonArray().apply { duties.forEach { add(it) } })
        }
        post("role") { ApiClient.groupApi.patchParticipant(momentId, participantId, idempotencyKey, body).data }
    }

    suspend fun removeParticipant(momentId: String, participantId: String, idempotencyKey: String): GroupWriteResult =
        withContext(Dispatchers.IO) {
            post("remove") { ApiClient.groupApi.removeParticipant(momentId, participantId, idempotencyKey, JsonObject()).data }
        }

    suspend fun saveGroupRecord(
        momentId: String,
        kind: String,
        title: String,
        status: String?,
        payload: Map<String, String>,
        idempotencyKey: String,
    ): GroupWriteResult = withContext(Dispatchers.IO) {
        val body = JsonObject().apply {
            addProperty("kind", kind)
            addProperty("title", title)
            if (!status.isNullOrBlank()) addProperty("status", status)
            add("payload", JsonObject().apply { payload.forEach { (k, v) -> if (v.isNotBlank()) addProperty(k, v) } })
        }
        post("group-record") { ApiClient.groupApi.postGroupRecord(momentId, idempotencyKey, body).data }
    }

    suspend fun saveLivingRule(momentId: String, title: String, ruleText: String, idempotencyKey: String): GroupWriteResult =
        withContext(Dispatchers.IO) {
            val body = JsonObject().apply {
                addProperty("title", title)
                addProperty("ruleText", ruleText)
            }
            post("living-rule") { ApiClient.groupApi.postLivingRule(momentId, idempotencyKey, body).data }
        }

    private suspend fun post(label: String, block: suspend () -> JsonObject): GroupWriteResult = try {
        val data = block()
        val id = listOf(
            "momentId", "expenseId", "contributionId", "settlementId", "planningItemId",
            "bookingId", "taskId", "pollId", "memoryId", "attendanceId", "milestoneId",
            "participantId", "inviteCode", "budgetId", "groupUpdateId",
            "weddingRecordId", "groupVendorId", "groupRecordId", "livingRuleId",
        ).firstNotNullOfOrNull { data.str(it) }
        if (id.isNullOrBlank()) GroupWriteResult.Failed("$label response missing resource id — not treated as saved", true)
        else GroupWriteResult.Confirmed(id, data)
    } catch (e: HttpException) {
        val raw = e.response()?.errorBody()?.string().orEmpty()
        val parsed = runCatching { JsonParser.parseString(raw).asJsonObject }.getOrNull()
        val message = parsed?.obj("error")?.str("message") ?: parsed?.str("message")
        GroupWriteResult.Failed(message?.takeIf { it.isNotBlank() } ?: "$label HTTP ${e.code()}", e.code() >= 500 || e.code() == 429)
    } catch (e: CancellationException) {
        throw e
    } catch (e: IOException) {
        GroupWriteResult.Failed("$label could not reach the API", true)
    } catch (e: Exception) {
        GroupWriteResult.Failed(e.message ?: "$label failed", true)
    }

    private suspend fun <T> safe(label: String, errors: MutableList<String>, block: suspend () -> T): T? = try {
        block()
    } catch (e: CancellationException) {
        throw e
    } catch (e: HttpException) {
        errors += "$label HTTP ${e.code()}"
        null
    } catch (e: IOException) {
        errors += "$label offline"
        null
    } catch (e: Exception) {
        errors += "$label ${e.message ?: "unavailable"}"
        null
    }

    private suspend fun <T> safeOptional(label: String, errors: MutableList<String>, block: suspend () -> T): T? = try {
        block()
    } catch (e: CancellationException) {
        throw e
    } catch (e: HttpException) {
        if (e.code() != 404) errors += "$label HTTP ${e.code()}"
        null
    } catch (e: IOException) {
        errors += "$label offline"
        null
    } catch (e: Exception) {
        errors += "$label ${e.message ?: "unavailable"}"
        null
    }
}

private fun formatGroupedAmountSafe(raw: String): String =
    runCatching { com.example.momentra.ui.money.formatGroupedAmount(raw) }.getOrDefault(raw)

private fun Throwable.toGroupError(label: String): Exception = when (this) {
    is HttpException -> {
        val raw = response()?.errorBody()?.string().orEmpty()
        val parsed = runCatching { JsonParser.parseString(raw).asJsonObject }.getOrNull()
        val message = parsed?.obj("error")?.str("message") ?: parsed?.str("message") ?: "$label HTTP ${code()}"
        IOException(message)
    }
    is IOException -> this
    else -> IOException(message ?: "$label failed")
}

private fun JsonObject?.items(key: String): List<JsonObject> {
    if (this == null) return emptyList()
    val arr = arr(key) ?: obj("payload")?.arr(key) ?: arr("items")
    return arr?.mapNotNull { el -> if (el.isJsonObject) el.asJsonObject else null }.orEmpty()
}

private fun JsonObject.toMoment(): GroupMomentCard? {
    val id = str("momentId") ?: return null
    return GroupMomentCard(
        id = id,
        title = str("title") ?: "Group moment",
        status = str("status") ?: "",
        typeCode = str("momentTypeCode") ?: "",
        family = str("groupFamily") ?: "",
        participantCount = get("participantCount")?.takeIf { it.isJsonPrimitive }?.asInt ?: 0,
    )
}

private fun JsonObject.str(key: String): String? =
    get(key)?.takeIf { !it.isJsonNull && it.isJsonPrimitive }?.asString

private fun JsonObject.moneyText(key: String): String? =
    get(key)?.takeIf { !it.isJsonNull && it.isJsonPrimitive }?.asString

private fun JsonObject.obj(key: String): JsonObject? =
    get(key)?.takeIf { it.isJsonObject }?.asJsonObject

private fun JsonObject.arr(key: String): JsonArray? =
    get(key)?.takeIf { it.isJsonArray }?.asJsonArray
