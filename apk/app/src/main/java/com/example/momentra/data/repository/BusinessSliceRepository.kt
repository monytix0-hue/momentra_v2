package com.example.momentra.data.repository

import com.example.momentra.data.api.ApiClient
import com.example.momentra.data.api.ApiService
import com.example.momentra.data.api.DecideOperatingEventBody
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.data.api.OperatingLineBody
import com.example.momentra.data.api.OperatingMasterBody
import com.example.momentra.data.api.OperatingContractBody
import com.example.momentra.data.api.RecordOperatingEventBody
import com.example.momentra.data.api.BusinessFacetDto
import com.example.momentra.data.api.BusinessFinancePayloadDto
import com.example.momentra.data.api.BusinessLifePayloadDto
import com.example.momentra.data.api.BusinessMemoryPayloadDto
import com.example.momentra.data.api.BusinessPulsePayloadDto
import com.example.momentra.data.api.CreateBusinessMemoryBody
import com.example.momentra.data.local.OfflineOutbox
import com.example.momentra.data.local.orQueueOffline
import com.example.momentra.data.local.orQueuePhoto
import com.example.momentra.data.api.CreateBusinessMemoryResultDto
import com.example.momentra.data.api.BusinessTimelineDto
import com.example.momentra.data.api.CreateBusinessApprovalRequestBody
import com.example.momentra.data.api.CreateBusinessApprovalRequestResultDto
import com.example.momentra.data.api.AttachExpenseMediaBody
import com.example.momentra.data.api.BusinessApprovalListDto
import com.example.momentra.data.api.BusinessExpenseListDto
import com.example.momentra.data.api.BusinessIssueListDto
import com.example.momentra.data.api.BusinessRevenueListDto
import com.example.momentra.data.api.CreateBusinessExpenseBody
import com.example.momentra.data.api.CreateBusinessExpenseResultDto
import com.example.momentra.data.api.ExpenseAttachmentDto
import com.example.momentra.data.api.CompanyLogoUploadResult
import com.example.momentra.data.api.MediaUploadCompleteBody
import com.example.momentra.data.api.MediaUploadIntentBody
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import com.example.momentra.data.api.CreateBusinessImprovementBody
import com.example.momentra.data.api.CreateBusinessImprovementResultDto
import com.example.momentra.data.api.CreateBusinessInvoiceBody
import com.example.momentra.data.api.CreateBusinessInvoiceResultDto
import com.example.momentra.data.api.CreateBusinessIssueBody
import com.example.momentra.data.api.CreateBusinessIssueResultDto
import com.example.momentra.data.api.CreateIssueEvidenceBody
import com.example.momentra.data.api.CreateIssueEvidenceResultDto
import com.example.momentra.data.api.CreateBusinessRevenueBody
import com.example.momentra.data.api.CreateBusinessRevenueResultDto
import com.example.momentra.data.api.CreateBusinessUpdateBody
import com.example.momentra.data.api.CreateBusinessUpdateResultDto
import com.example.momentra.data.api.CreateBusinessVendorBody
import com.example.momentra.data.api.CreateBusinessVendorResultDto
import com.example.momentra.data.api.CreateKhataEntryBody
import com.example.momentra.data.api.CreateKhataEntryResultDto
import com.example.momentra.data.api.CreateKhataPartyBody
import com.example.momentra.data.api.CreateKhataPartyResultDto
import com.example.momentra.data.api.KhataPartyEntriesDto
import com.example.momentra.data.api.KhataPartyListDto
import com.example.momentra.data.api.CreateSlaCheckBody
import com.example.momentra.data.api.CreateSlaCheckResultDto
import com.example.momentra.data.api.CreateSlaDefinitionBody
import com.example.momentra.data.api.CreateSlaDefinitionResultDto
import com.example.momentra.data.api.CreateVendorContractBody
import com.example.momentra.data.api.CreateVendorContractResultDto
import com.example.momentra.data.api.DecideApprovalBody
import com.example.momentra.data.api.DecideApprovalResultDto
import com.example.momentra.data.api.UpdateBusinessVendorBody
import com.example.momentra.data.api.UpdateBusinessVendorResultDto
import com.example.momentra.data.api.CreateMilestoneBody
import com.example.momentra.data.api.CreateMilestoneResultDto
import com.example.momentra.data.api.CreateRiskBody
import com.example.momentra.data.api.CreateRiskResultDto
import com.example.momentra.data.api.CreateTaxObligationBody
import com.example.momentra.data.api.CreateTaxObligationResultDto
import com.example.momentra.data.api.CreateForecastScenarioBody
import com.example.momentra.data.api.CreateForecastScenarioResultDto
import com.example.momentra.data.api.CreateInvestorUpdateBody
import com.example.momentra.data.api.CreateInvestorUpdateResultDto
import com.example.momentra.data.api.CreateBudgetAlertBody
import com.example.momentra.data.api.CreateBudgetAlertResultDto
import com.example.momentra.data.api.CreateBusinessReviewBody
import com.example.momentra.data.api.CreateBusinessReviewResultDto
import com.example.momentra.data.api.CreateDecisionBody
import com.example.momentra.data.api.CreateDecisionResultDto
import com.example.momentra.data.api.CreateMeetingRecordBody
import com.example.momentra.data.api.CreateMeetingRecordResultDto
import com.example.momentra.data.api.CreateRecognitionBody
import com.example.momentra.data.api.CreateRecognitionResultDto
import com.example.momentra.data.api.CreateRetrospectiveBody
import com.example.momentra.data.api.CreateRetrospectiveResultDto
import com.example.momentra.data.api.CreateActivityLogEntryBody
import com.example.momentra.data.api.CreateActivityLogEntryResultDto
import com.example.momentra.data.api.CapacityDto
import com.example.momentra.data.api.WorkloadDto
import com.example.momentra.data.api.MomDeltasDto
import com.example.momentra.data.api.ProgressSnapshotDto
import com.example.momentra.data.api.RosterDto
import com.example.momentra.data.api.WeeklyReportDto
import com.example.momentra.data.api.ShareLinkResultDto
import com.example.momentra.data.api.VendorListDto
import com.example.momentra.data.api.mapHttpFailure
import com.example.momentra.data.api.parseErrorMessage
import com.example.momentra.data.api.unrecognizedKeysFromMessage
import retrofit2.HttpException
import java.io.IOException
import java.util.UUID

class BusinessSliceRepository(
    private val api: ApiService = ApiClient.apiService,
) {
    suspend fun getOperating(
        momentId: String,
        period: String? = null,
        status: String? = null,
        from: String? = null,
        to: String? = null,
    ): Result<OperatingProjectionDto> = runCatching {
        api.getOperatingMoment(
            momentId = momentId,
            period = period,
            status = status,
            from = from,
            to = to,
        ).data
    }.recoverCatching { e -> throw mapError(e) }

    /** Callers: OperatingMomentScreens — GET /widgets. Server coverage only; no client totals. */
    suspend fun getWidgets(
        momentId: String,
        period: String? = null,
        from: String? = null,
        to: String? = null,
    ): Result<com.example.momentra.data.api.WidgetsProjectionDto> = runCatching {
        api.getBusinessMomentWidgets(momentId, period, from, to).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun getWidgetSources(
        momentId: String,
        widgetId: String,
        /** View-all chips: `this_month` · `last_month` · `custom` (with [from]/[to]). */
        period: String? = null,
        /** `all` · `open` · `done` · `overdue` · `settled`. */
        status: String? = null,
        from: String? = null,
        to: String? = null,
    ): Result<com.example.momentra.data.api.WidgetSourcesDto> = runCatching {
        api.getBusinessMomentWidgetSources(momentId, widgetId, period, status, from, to).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun recordOperatingEvent(
        momentId: String,
        eventType: String,
        title: String,
        amount: String?,
        note: String?,
        channelName: String? = null,
        counterpartyName: String? = null,
        paymentStatus: String? = null,
        occurredAt: String? = null,
        parentEventId: String? = null,
        quantity: String? = null,
        unit: String? = null,
        lines: List<OperatingLineBody>? = null,
        master: OperatingMasterBody? = null,
        revisesEventId: String? = null,
        dueAt: String? = null,
        contract: com.example.momentra.data.api.OperatingContractBody? = null,
        reportingMode: String? = null,
        metricCode: String? = null,
        budgetCategory: String? = null,
        paymentState: String? = null,
        activityStatus: String? = null,
        attributedSales: String? = null,
        revisionKind: String? = null,
        rejectedQuantity: String? = null,
        costBasis: String? = null,
        overlapDeduped: Boolean? = null,
        creativeVersion: String? = null,
        resultSource: String? = null,
        idempotencyKey: String? = null,
        effectiveFrom: String? = null,
        periodStart: String? = null,
        periodEnd: String? = null,
        supersedesEventId: String? = null,
        evidenceUrl: String? = null,
        expectedVersion: Int? = null,
    ): Result<Unit> = runCatching {
        val body = RecordOperatingEventBody(
            eventType = eventType,
            title = title,
            amount = wireOperatingAmount(amount),
            note = note,
            counterpartyName = counterpartyName,
            channelName = channelName,
            paymentStatus = normalizeOperatingPaymentStatus(paymentStatus),
            occurredAt = occurredAt,
            parentEventId = parentEventId,
            quantity = wireOperatingAmount(quantity),
            unit = unit,
            lines = normalizeOperatingLines(lines),
            master = master?.let { normalizeOperatingMaster(it) },
            dueAt = dueAt,
            contract = normalizeOperatingContract(contract),
            reportingMode = reportingMode,
            metricCode = metricCode,
            budgetCategory = budgetCategory,
            paymentState = paymentState,
            activityStatus = normalizeOperatingActivityStatus(activityStatus),
            attributedSales = attributedSales,
            revisionKind = revisionKind,
            rejectedQuantity = rejectedQuantity,
            costBasis = costBasis,
            overlapDeduped = overlapDeduped,
            creativeVersion = creativeVersion,
            resultSource = resultSource,
            idempotencyKey = idempotencyKey,
            effectiveFrom = effectiveFrom,
            periodStart = periodStart,
            periodEnd = periodEnd,
            supersedesEventId = supersedesEventId,
            evidenceUrl = evidenceUrl?.takeIf { it.isNotBlank() },
            expectedVersion = expectedVersion?.takeIf { !revisesEventId.isNullOrBlank() },
        )
        // Callers: TypedOperatingQuickAddForm — reuse client idempotencyKey for retries.
        // User: "Use idempotency keys for submission and retries."
        val key = idempotencyKey?.takeIf { it.isNotBlank() } ?: UUID.randomUUID().toString()
        if (revisesEventId.isNullOrBlank()) {
            api.recordOperatingEvent(momentId, key, body)
        } else {
            api.reviseOperatingEvent(momentId, revisesEventId, key, body)
        }
        Unit
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun decideOperatingEvent(
        momentId: String,
        eventId: String,
        decision: String,
        /** QA-08: Reject / Changes need a reason (marketing). */
        reason: String? = null,
        idempotencyKey: String? = null,
    ): Result<Unit> = runCatching {
        api.decideOperatingEvent(
            momentId = momentId,
            eventId = eventId,
            idempotencyKey = idempotencyKey?.takeIf { it.isNotBlank() } ?: UUID.randomUUID().toString(),
            body = DecideOperatingEventBody(decision = decision, reason = reason?.takeIf { it.isNotBlank() }),
        )
        Unit
    }.recoverCatching { e -> throw mapError(e) }

    /**
     * Structured reprint payload for an invoice or challan. The server never renders a
     * PDF; the device draws the document from this read model.
     */
    suspend fun getOperatingDocument(
        momentId: String,
        eventId: String,
        kind: String = "INVOICE",
    ): Result<com.example.momentra.data.api.OperatingDocumentDto> = runCatching {
        api.getOperatingDocument(momentId, eventId, kind).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun searchHsn(
        query: String = "",
        limit: Int = 25,
    ): Result<com.example.momentra.data.api.HsnLookupResponseDto> = runCatching {
        api.searchHsn(query.ifBlank { null }, limit).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun listMasters(
        companyId: String,
        kind: String? = null,
        search: String? = null,
        momentId: String? = null,
        momentIdExact: Boolean? = null,
        includeArchived: Boolean? = null,
    ): Result<List<com.example.momentra.data.api.OperatingMasterDto>> = runCatching {
        api.listOperatingMasters(companyId, kind, search, momentId, momentIdExact, includeArchived).data.items
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createMaster(
        companyId: String,
        body: com.example.momentra.data.api.OperatingMasterBody,
    ): Result<com.example.momentra.data.api.OperatingMasterDto> = runCatching {
        try {
            api.createOperatingMaster(companyId, UUID.randomUUID().toString(), body).data
        } catch (e: HttpException) {
            // Production (api.momentra.tech) still uses a create schema that rejects `status`.
            // The column and PATCH already accept it; retry once without the key so Save SKU
            // works until that schema is deployed. Defaults to ACTIVE server-side.
            val raw = e.response()?.errorBody()?.string().orEmpty()
            val message = parseErrorMessage(raw).orEmpty()
            if (body.status != null && unrecognizedKeysFromMessage(message).contains("status")) {
                api.createOperatingMaster(companyId, UUID.randomUUID().toString(), body.copy(status = null)).data
            } else {
                throw mappedHttpError(e.code(), raw)
            }
        }
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun updateMaster(
        companyId: String,
        masterId: String,
        body: com.example.momentra.data.api.OperatingMasterUpdateBody,
    ): Result<com.example.momentra.data.api.OperatingMasterDto> = runCatching {
        api.updateOperatingMaster(companyId, masterId, UUID.randomUUID().toString(), body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun archiveMaster(
        companyId: String,
        masterId: String,
        expectedVersion: Int,
    ): Result<com.example.momentra.data.api.OperatingMasterDto> = runCatching {
        api.archiveOperatingMaster(
            companyId,
            masterId,
            UUID.randomUUID().toString(),
            com.example.momentra.data.api.OperatingMasterArchiveBody(expectedVersion = expectedVersion),
        ).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun listPriceLists(
        companyId: String,
        momentId: String? = null,
        includeArchived: Boolean? = null,
    ): Result<List<com.example.momentra.data.api.OperatingPriceListDto>> = runCatching {
        api.listOperatingPriceLists(companyId, momentId, includeArchived).data.items
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createPriceList(
        companyId: String,
        body: com.example.momentra.data.api.OperatingPriceListBody,
    ): Result<com.example.momentra.data.api.OperatingPriceListDto> = runCatching {
        api.createOperatingPriceList(companyId, UUID.randomUUID().toString(), body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun updatePriceList(
        companyId: String,
        priceListId: String,
        body: com.example.momentra.data.api.OperatingPriceListUpdateBody,
    ): Result<com.example.momentra.data.api.OperatingPriceListDto> = runCatching {
        api.updateOperatingPriceList(companyId, priceListId, UUID.randomUUID().toString(), body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun getPulse(momentId: String): Result<BusinessFacetDto<BusinessPulsePayloadDto>> = runCatching {
        api.getBusinessPulse(momentId).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun getLife(momentId: String): Result<BusinessFacetDto<BusinessLifePayloadDto>> = runCatching {
        api.getBusinessLife(momentId).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun getMemory(momentId: String): Result<BusinessFacetDto<BusinessMemoryPayloadDto>> = runCatching {
        api.getBusinessMemory(momentId).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun getFinance(momentId: String): Result<BusinessFacetDto<BusinessFinancePayloadDto>> = runCatching {
        api.getBusinessFinance(momentId).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun getActivity(
        momentId: String,
        cursor: String? = null,
        limit: Int = 20,
    ): Result<ActivityPage> = runCatching {
        val env = api.getBusinessActivity(momentId = momentId, cursor = cursor, limit = limit)
        ActivityPage(items = env.data.items, nextCursor = env.nextCursor ?: env.data.nextCursor)
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun getMomentTimeline(
        momentId: String,
        limit: Int = 50,
    ): Result<BusinessTimelineDto> = runCatching {
        api.getBusinessMomentTimeline(momentId = momentId, limit = limit).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createMemory(
        momentId: String,
        body: CreateBusinessMemoryBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateBusinessMemoryResultDto> = runCatching {
        api.createBusinessMemory(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.orQueueOffline(
        path = "v1/business/moments/$momentId/memories",
        momentId = momentId,
        idempotencyKey = idempotencyKey,
        body = body,
        placeholder = CreateBusinessMemoryResultDto(
            memoryId = OfflineOutbox.LOCAL_ID,
            momentId = momentId,
            title = body.title,
        ),
        mapError = ::mapError,
    )

    suspend fun createExpense(
        momentId: String,
        body: CreateBusinessExpenseBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateBusinessExpenseResultDto> = runCatching {
        api.createBusinessExpense(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.orQueueOffline(
        path = "v1/moments/$momentId/business-expenses",
        momentId = momentId,
        idempotencyKey = idempotencyKey,
        body = body,
        placeholder = CreateBusinessExpenseResultDto(
            expenseId = OfflineOutbox.LOCAL_ID,
            momentId = momentId,
            amount = body.amount,
            currencyCode = body.currencyCode,
            status = "QUEUED",
        ),
        mapError = ::mapError,
    )

    suspend fun listExpenses(momentId: String): Result<BusinessExpenseListDto> = runCatching {
        api.listBusinessExpenses(momentId).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun uploadAndAttachExpenseMedia(
        momentId: String,
        expenseId: String,
        bytes: ByteArray,
        contentType: String = "image/jpeg",
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<ExpenseAttachmentDto> {
        val path = "v1/moments/$momentId/expenses/$expenseId/attachments"
        val queued = ExpenseAttachmentDto(uploadId = OfflineOutbox.LOCAL_ID, status = "QUEUED")
        if (expenseId == OfflineOutbox.LOCAL_ID) {
            OfflineOutbox.enqueuePhoto(path, momentId, bytes, contentType, momentId, expenseId)
            return Result.success(queued)
        }
        return runCatching {
        val uploadId = uploadMomentMedia(
            momentId = momentId,
            bytes = bytes,
            contentType = contentType,
            idempotencyKey = idempotencyKey,
        ).getOrThrow()
        api.attachExpenseMedia(
            momentId = momentId,
            expenseId = expenseId,
            body = AttachExpenseMediaBody(uploadId = uploadId),
        ).data
        }.recoverCatching { e -> throw mapError(e) }
            .orQueuePhoto(path, momentId, bytes, contentType, momentId, expenseId, queued, ::mapError)
    }

    /** Upload bytes to moment-scoped media storage; returns uploadId. */
    suspend fun uploadMomentMedia(
        momentId: String,
        bytes: ByteArray,
        contentType: String = "application/octet-stream",
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<String> = runCatching {
        val intent = api.createMediaUploadIntent(
            idempotencyKey = idempotencyKey,
            body = MediaUploadIntentBody(
                contentType = contentType,
                byteSize = bytes.size,
                scopeType = "MOMENT",
                scopeId = momentId,
            ),
        ).data
        val storageKey = intent.storageKey ?: error("Upload intent missing storageKey")
        val client = okhttp3.OkHttpClient()
        val putReq = okhttp3.Request.Builder()
            .url(intent.signedUrl)
            .put(bytes.toRequestBody(contentType.toMediaType()))
            .header("Content-Type", contentType)
            .build()
        val putOk = withContext(Dispatchers.IO) {
            client.newCall(putReq).execute().use { it.isSuccessful }
        }
        if (!putOk) error("Failed to upload media bytes to storage")
        api.completeMediaUpload(
            uploadId = intent.uploadId,
            idempotencyKey = UUID.randomUUID().toString(),
            body = MediaUploadCompleteBody(storageKey = storageKey),
        )
        intent.uploadId
    }.recoverCatching { e -> throw mapError(e) }

    /**
     * Upload a company logo via existing media pipeline.
     * Callers: MomentCreateViewModel.uploadSetupLogo (BusinessSetupShell).
     * Returns mediaId + optional downloadUrl from complete.
     */
    suspend fun uploadCompanyLogo(
        companyId: String,
        bytes: ByteArray,
        contentType: String = "image/jpeg",
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CompanyLogoUploadResult> = runCatching {
        val intent = api.createMediaUploadIntent(
            idempotencyKey = idempotencyKey,
            body = MediaUploadIntentBody(
                contentType = contentType,
                byteSize = bytes.size,
                scopeType = "COMPANY",
                scopeId = companyId,
            ),
        ).data
        val storageKey = intent.storageKey ?: error("Upload intent missing storageKey")
        val client = okhttp3.OkHttpClient()
        val putReq = okhttp3.Request.Builder()
            .url(intent.signedUrl)
            .put(bytes.toRequestBody(contentType.toMediaType()))
            .header("Content-Type", contentType)
            .build()
        val putOk = withContext(Dispatchers.IO) {
            client.newCall(putReq).execute().use { it.isSuccessful }
        }
        if (!putOk) error("Failed to upload media bytes to storage")
        val completed = api.completeMediaUpload(
            uploadId = intent.uploadId,
            idempotencyKey = UUID.randomUUID().toString(),
            body = MediaUploadCompleteBody(storageKey = storageKey),
        ).data
        CompanyLogoUploadResult(
            mediaId = completed.mediaId,
            downloadUrl = completed.downloadUrl,
        )
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createRevenue(
        momentId: String,
        body: CreateBusinessRevenueBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateBusinessRevenueResultDto> = runCatching {
        api.createBusinessRevenue(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.orQueueOffline(
        path = "v1/moments/$momentId/revenues",
        momentId = momentId,
        idempotencyKey = idempotencyKey,
        body = body,
        placeholder = CreateBusinessRevenueResultDto(
            revenueId = OfflineOutbox.LOCAL_ID,
            amount = body.amount,
            currencyCode = body.currencyCode,
            status = "QUEUED",
        ),
        mapError = ::mapError,
    )

    suspend fun createInvoice(
        momentId: String,
        body: CreateBusinessInvoiceBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateBusinessInvoiceResultDto> = runCatching {
        api.createBusinessInvoice(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun decideApproval(
        approvalRequestId: String,
        decision: String,
        reason: String? = null,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<DecideApprovalResultDto> = runCatching {
        api.decideApproval(
            approvalRequestId = approvalRequestId,
            idempotencyKey = idempotencyKey,
            body = DecideApprovalBody(decision = decision, reason = reason),
        ).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createVendor(
        companyId: String,
        body: CreateBusinessVendorBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateBusinessVendorResultDto> = runCatching {
        api.createBusinessVendor(companyId = companyId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createKhataParty(
        companyId: String,
        body: CreateKhataPartyBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateKhataPartyResultDto> = runCatching {
        api.createKhataParty(companyId = companyId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun listKhataParties(
        companyId: String,
        partyKind: String = "CUSTOMER",
    ): Result<KhataPartyListDto> = runCatching {
        api.listKhataParties(companyId = companyId, partyKind = partyKind).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun listKhataPartyEntries(
        companyId: String,
        partyId: String,
    ): Result<KhataPartyEntriesDto> = runCatching {
        api.listKhataPartyEntries(companyId = companyId, partyId = partyId).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createKhataEntry(
        momentId: String,
        body: CreateKhataEntryBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateKhataEntryResultDto> = runCatching {
        api.createKhataEntry(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun updateVendor(
        companyId: String,
        vendorId: String,
        body: UpdateBusinessVendorBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<UpdateBusinessVendorResultDto> = runCatching {
        api.updateBusinessVendor(
            companyId = companyId,
            vendorId = vendorId,
            idempotencyKey = idempotencyKey,
            body = body,
        ).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createVendorContract(
        companyId: String,
        vendorId: String,
        body: CreateVendorContractBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateVendorContractResultDto> = runCatching {
        api.createVendorContract(
            companyId = companyId,
            vendorId = vendorId,
            idempotencyKey = idempotencyKey,
            body = body,
        ).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createSlaDefinition(
        companyId: String,
        vendorId: String,
        body: CreateSlaDefinitionBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateSlaDefinitionResultDto> = runCatching {
        api.createSlaDefinition(
            companyId = companyId,
            vendorId = vendorId,
            idempotencyKey = idempotencyKey,
            body = body,
        ).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createSlaCheck(
        companyId: String,
        slaDefinitionId: String,
        body: CreateSlaCheckBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateSlaCheckResultDto> = runCatching {
        api.createSlaCheck(
            companyId = companyId,
            slaDefinitionId = slaDefinitionId,
            idempotencyKey = idempotencyKey,
            body = body,
        ).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createIssue(
        momentId: String,
        body: CreateBusinessIssueBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateBusinessIssueResultDto> = runCatching {
        api.createBusinessIssue(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createIssueEvidence(
        momentId: String,
        issueId: String,
        body: CreateIssueEvidenceBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateIssueEvidenceResultDto> = runCatching {
        api.createIssueEvidence(momentId = momentId, issueId = issueId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createImprovement(
        momentId: String,
        body: CreateBusinessImprovementBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateBusinessImprovementResultDto> = runCatching {
        api.createBusinessImprovement(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createBusinessUpdate(
        momentId: String,
        body: CreateBusinessUpdateBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateBusinessUpdateResultDto> = runCatching {
        api.createBusinessUpdate(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createApprovalRequest(
        momentId: String,
        body: CreateBusinessApprovalRequestBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateBusinessApprovalRequestResultDto> = runCatching {
        api.createBusinessApprovalRequest(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    // --- Business Deployment Closure wrappers ---

    suspend fun createMilestone(
        momentId: String,
        body: CreateMilestoneBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateMilestoneResultDto> = runCatching {
        api.createMilestone(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createRisk(
        momentId: String,
        body: CreateRiskBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateRiskResultDto> = runCatching {
        api.createRisk(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createTaxObligation(
        momentId: String,
        body: CreateTaxObligationBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateTaxObligationResultDto> = runCatching {
        api.createTaxObligation(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createForecastScenario(
        momentId: String,
        body: CreateForecastScenarioBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateForecastScenarioResultDto> = runCatching {
        api.createForecastScenario(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createInvestorUpdate(
        momentId: String,
        body: CreateInvestorUpdateBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateInvestorUpdateResultDto> = runCatching {
        api.createInvestorUpdate(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createBudgetAlert(
        momentId: String,
        body: CreateBudgetAlertBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateBudgetAlertResultDto> = runCatching {
        api.createBudgetAlert(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createBusinessReview(
        momentId: String,
        body: CreateBusinessReviewBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateBusinessReviewResultDto> = runCatching {
        api.createBusinessReview(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createDecision(
        momentId: String,
        body: CreateDecisionBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateDecisionResultDto> = runCatching {
        api.createDecision(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createMeetingRecord(
        momentId: String,
        body: CreateMeetingRecordBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateMeetingRecordResultDto> = runCatching {
        api.createMeetingRecord(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createRecognition(
        momentId: String,
        body: CreateRecognitionBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateRecognitionResultDto> = runCatching {
        api.createRecognition(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createRetrospective(
        momentId: String,
        body: CreateRetrospectiveBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateRetrospectiveResultDto> = runCatching {
        api.createRetrospective(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createActivityLogEntry(
        momentId: String,
        body: CreateActivityLogEntryBody,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<CreateActivityLogEntryResultDto> = runCatching {
        api.createActivityLogEntry(momentId = momentId, idempotencyKey = idempotencyKey, body = body).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun getCapacity(momentId: String): Result<CapacityDto> = runCatching {
        api.getBusinessCapacity(momentId).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun getWorkload(momentId: String): Result<WorkloadDto> = runCatching {
        api.getBusinessWorkload(momentId).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun getMomDeltas(momentId: String): Result<MomDeltasDto> = runCatching {
        api.getBusinessMomDeltas(momentId).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun getProgressSnapshot(momentId: String): Result<ProgressSnapshotDto> = runCatching {
        api.getBusinessProgressSnapshot(momentId).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun getRoster(momentId: String): Result<RosterDto> = runCatching {
        api.getBusinessRoster(momentId).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun getWeeklyReport(momentId: String): Result<WeeklyReportDto> = runCatching {
        api.getBusinessWeeklyReport(momentId).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun createShareLink(
        momentId: String,
        idempotencyKey: String = UUID.randomUUID().toString(),
    ): Result<ShareLinkResultDto> = runCatching {
        api.createShareLink(momentId = momentId, idempotencyKey = idempotencyKey).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun listCompanyVendors(
        companyId: String,
    ): Result<VendorListDto> = runCatching {
        api.listCompanyVendors(companyId).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun listIssues(momentId: String): Result<BusinessIssueListDto> = runCatching {
        api.listBusinessIssues(momentId).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun listPendingApprovals(momentId: String): Result<BusinessApprovalListDto> = runCatching {
        api.listBusinessApprovals(momentId).data
    }.recoverCatching { e -> throw mapError(e) }

    suspend fun listRevenues(momentId: String): Result<BusinessRevenueListDto> = runCatching {
        api.listBusinessRevenues(momentId).data
    }.recoverCatching { e -> throw mapError(e) }

    private fun mappedHttpError(status: Int, raw: String?): Throwable {
        val body = raw.orEmpty()
        val code = Regex("\"code\"\\s*:\\s*\"([^\"]+)\"").find(body)?.groupValues?.getOrNull(1)
        val msg = parseErrorMessage(body)
        return mapHttpFailure(
            status, code, msg,
            com.example.momentra.data.api.parseFieldErrors(body),
            com.example.momentra.data.api.parseErrorReason(body),
        )
    }

    private fun mapError(e: Throwable): Throwable = when (e) {
        is HttpException -> mappedHttpError(e.code(), e.response()?.errorBody()?.string())
        is IOException -> com.example.momentra.data.api.ApiResultException.Network(cause = e)
        else -> e
    }
}

/** Wire: NONE|PENDING|READY|PAID|COLLECTED — map legacy capture tokens. */
private fun normalizeOperatingPaymentStatus(raw: String?): String? {
    if (raw.isNullOrBlank()) return raw
    return when (raw.trim().uppercase()) {
        "OPEN", "UNPAID", "DUE", "OWED", "PAY_LATER" -> "PENDING"
        "PARTIAL", "PART", "PART_PAID", "PARTIALLY_PAID" -> "PENDING"
        "SETTLED", "COMPLETE", "COMPLETED" -> "PAID"
        "RECEIVED" -> "COLLECTED"
        else -> raw.trim().uppercase()
    }
}

/** Wire: OPEN|DONE|IN_PROGRESS|BLOCKED|POSTPONED|COMPLETED|CANCELLED. */
private fun normalizeOperatingActivityStatus(raw: String?): String? {
    if (raw.isNullOrBlank()) return raw
    return when (raw.trim().uppercase()) {
        "PICKING", "READY_TO_PICK", "READY", "DISPATCHED", "FULFILLED", "ACTIVE", "PLANNED" -> "IN_PROGRESS"
        "DONE", "COMPLETE", "FULFIL" -> "COMPLETED"
        "HOLD", "ON_HOLD", "HELD" -> "BLOCKED"
        else -> raw.trim().uppercase()
    }
}

private fun normalizeOperatingContract(
    contract: OperatingContractBody?,
): OperatingContractBody? {
    if (contract == null) return null
    val tax = contract.taxMode?.trim()?.uppercase()
    val taxOn = tax == "INCLUSIVE" || tax == "EXCLUSIVE"
    return contract.copy(
        goodsStatus = normalizeGoodsStatus(contract.goodsStatus),
        orderStatus = normalizeOrderStatus(contract.orderStatus),
        shipmentStatus = normalizeShipmentStatus(contract.shipmentStatus),
        receiptState = normalizeReceiptState(contract.receiptState),
        deliveryStatus = normalizeDeliveryStatus(contract.deliveryStatus),
        holdStatus = normalizeHoldStatus(contract.holdStatus),
        receivedAmount = wireOperatingAmount(contract.receivedAmount),
        quantityReceived = wireOperatingAmount(contract.quantityReceived),
        taxMode = when (tax) {
            "INCLUSIVE", "EXCLUSIVE", "NOT_CONFIGURED" -> tax
            else -> contract.taxMode
        },
        gstRate = if (taxOn) wireOperatingAmount(contract.gstRate) else null,
        taxAmount = wireOperatingAmount(contract.taxAmount),
        fxRate = wireOperatingAmount(contract.fxRate),
    )
}

/** Backend `amountSchema` = `^\d+(\.\d{1,4})?$` — strip ₹ / commas. */
private fun wireOperatingAmount(raw: String?): String? {
    if (raw.isNullOrBlank()) return null
    val cleaned = raw.trim()
        .removePrefix("₹")
        .replace(",", "")
        .filter { it.isDigit() || it == '.' }
    if (cleaned.isBlank()) return null
    val match = Regex("""^\d+(?:\.\d{1,4})?""").find(cleaned) ?: return null
    return match.value
}

/** Line taxMode is INCLUSIVE|EXCLUSIVE only — never NOT_CONFIGURED. */
private fun normalizeOperatingLines(lines: List<OperatingLineBody>?): List<OperatingLineBody>? {
    if (lines.isNullOrEmpty()) return lines
    return lines.map { line ->
        val tax = when (line.taxMode?.trim()?.uppercase()) {
            "INCLUSIVE", "EXCLUSIVE" -> line.taxMode!!.trim().uppercase()
            else -> null
        }
        line.copy(
            quantity = wireOperatingAmount(line.quantity) ?: line.quantity,
            unitPrice = wireOperatingAmount(line.unitPrice),
            taxMode = tax,
            gstRate = if (tax == null) null else wireOperatingAmount(line.gstRate),
            masterId = line.masterId?.takeIf { it.isNotBlank() && !it.startsWith("local-") && !it.startsWith("seed-") },
        )
    }
}

private fun normalizeOperatingMaster(master: OperatingMasterBody): OperatingMasterBody =
    master.copy(
        conversionToBase = wireOperatingAmount(master.conversionToBase),
        sellPrice = wireOperatingAmount(master.sellPrice),
        purchasePrice = wireOperatingAmount(master.purchasePrice),
        mrp = wireOperatingAmount(master.mrp),
        gstRate = wireOperatingAmount(master.gstRate),
        hsn = master.hsn?.filter { it.isDigit() }?.take(16)?.ifBlank { null },
        salePriceIncludesGst = master.salePriceIncludesGst?.trim()?.uppercase()?.takeIf { it in setOf("YES", "NO") },
        purchasePriceIncludesGst = master.purchasePriceIncludesGst?.trim()?.uppercase()?.takeIf { it in setOf("YES", "NO") },
        priceIncludesGst = master.priceIncludesGst?.trim()?.uppercase()?.takeIf { it in setOf("YES", "NO") },
    )

/** Wire: DELIVERED|PARTIAL|LATER. */
private fun normalizeGoodsStatus(raw: String?): String? {
    if (raw.isNullOrBlank()) return raw
    return when (raw.trim().uppercase()) {
        "RECEIVED", "FULL", "FULLY_DELIVERED", "COMPLETE", "COMPLETED" -> "DELIVERED"
        "PART", "PART_RECEIVED", "PARTIALLY_DELIVERED" -> "PARTIAL"
        "AWAITING", "PENDING", "NOT_YET", "LATER" -> "LATER"
        "DRAFT" -> "LATER"
        else -> raw.trim().uppercase()
    }
}

/** Wire: PLACED|PREPARING|READY|COMPLETED|CANCELLED. */
private fun normalizeOrderStatus(raw: String?): String? {
    if (raw.isNullOrBlank()) return raw
    return when (raw.trim().uppercase()) {
        "OPEN", "SENT", "DRAFT", "PLACED", "BOOKED" -> "PLACED"
        "CONFIRMED" -> "CONFIRMED"
        "PARTIAL", "PICKING", "READY_TO_PICK", "IN_PROGRESS", "PREPARING" -> "PREPARING"
        "ON_HOLD", "HOLD", "HELD" -> "PLACED"
        "DISPATCHED", "FULFILLED", "DONE", "COMPLETE", "FULFIL" -> "COMPLETED"
        "READY" -> "READY"
        "CANCELLED", "CANCELED" -> "CANCELLED"
        else -> raw.trim().uppercase()
    }
}

/** Wire: PLACED|IN_TRANSIT|DELIVERED|CANCELLED. */
private fun normalizeShipmentStatus(raw: String?): String? {
    if (raw.isNullOrBlank()) return raw
    return when (raw.trim().uppercase()) {
        "PICKING", "READY_TO_PICK", "READY", "PLACED", "OPEN", "DRAFT" -> "PLACED"
        "DISPATCHED", "IN_TRANSIT", "SHIPPED" -> "IN_TRANSIT"
        "FULFILLED", "FULFIL", "DELIVERED", "DONE", "COMPLETE", "COMPLETED" -> "DELIVERED"
        "CANCELLED", "CANCELED" -> "CANCELLED"
        else -> raw.trim().uppercase()
    }
}

/** Wire: RECEIVED|PART_RECEIVED|AWAITING. */
private fun normalizeReceiptState(raw: String?): String? {
    if (raw.isNullOrBlank()) return raw
    return when (raw.trim().uppercase()) {
        "PARTIAL", "PART" -> "PART_RECEIVED"
        "PENDING", "LATER", "OPEN" -> "AWAITING"
        else -> raw.trim().uppercase()
    }
}

/** Wire: PLANNED|DISPATCHED|DELIVERED|ACCEPTED|RETURNED. */
private fun normalizeDeliveryStatus(raw: String?): String? {
    if (raw.isNullOrBlank()) return raw
    val token = raw.trim().uppercase()
    return when {
        token in setOf("PLANNED", "DISPATCHED", "DELIVERED", "ACCEPTED", "RETURNED") -> token
        token in setOf("PICKING", "READY_TO_PICK", "READY", "OPEN", "DRAFT") -> "PLANNED"
        token in setOf("IN_TRANSIT", "SHIPPED") -> "DISPATCHED"
        token in setOf("FULFILLED", "FULFIL", "DONE", "COMPLETE", "COMPLETED") -> "DELIVERED"
        // Free-form mode chips (e.g. "Floor run") are not wire tokens — drop them.
        else -> null
    }
}

/** Wire: NONE|HELD|RELEASED. */
private fun normalizeHoldStatus(raw: String?): String? {
    if (raw.isNullOrBlank()) return raw
    return when (raw.trim().uppercase()) {
        "ON_HOLD", "HOLD", "HELD", "TRUE" -> "HELD"
        "RELEASE", "RELEASED", "OPEN" -> "RELEASED"
        else -> raw.trim().uppercase()
    }
}
