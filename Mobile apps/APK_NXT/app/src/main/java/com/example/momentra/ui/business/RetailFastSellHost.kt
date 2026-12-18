package com.example.momentra.ui.business

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.BizAccountDto
import com.example.momentra.data.api.BizCategoryDto
import com.example.momentra.data.api.BizLocationDto
import com.example.momentra.data.api.BizPartyDto
import com.example.momentra.data.api.BizProductDto
import com.example.momentra.data.api.BizUomDto
import com.example.momentra.data.repository.BusinessRepository
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian
import kotlinx.coroutines.launch
import java.math.BigDecimal
import java.util.UUID

private val RetailAccent = Color(0xFF76D9FA)

/**
 * Retail V2.3 Fast Sell — counter-first product browse → basket → checkout → RecordSale.
 * Ready-for-next-sale: clears basket and returns to catalogue after successful save.
 */
@Composable
fun RetailFastSellHost(
    companyId: String,
    momentId: String,
    currencyCode: String,
    repo: BusinessRepository,
    onBack: () -> Unit,
    onOpenMasterData: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val scope = rememberCoroutineScope()
    var phase by remember { mutableStateOf(RetailFastPhase.Catalogue) }
    var loading by remember { mutableStateOf(true) }
    var saving by remember { mutableStateOf(false) }
    var banner by remember { mutableStateOf<String?>(null) }
    var toast by remember { mutableStateOf<String?>(null) }

    var query by remember { mutableStateOf("") }
    var categories by remember { mutableStateOf<List<BizCategoryDto>>(emptyList()) }
    var selectedCategoryId by remember { mutableStateOf<String?>(null) }
    var selectedSubcategoryId by remember { mutableStateOf<String?>(null) }
    var products by remember { mutableStateOf<List<BizProductDto>>(emptyList()) }
    var uoms by remember { mutableStateOf<List<BizUomDto>>(emptyList()) }
    var accounts by remember { mutableStateOf<List<BizAccountDto>>(emptyList()) }
    var locations by remember { mutableStateOf<List<BizLocationDto>>(emptyList()) }
    var customers by remember { mutableStateOf<List<BizPartyDto>>(emptyList()) }
    var walkIn by remember { mutableStateOf<BizPartyDto?>(null) }

    var basket by remember { mutableStateOf<Map<String, RetailBasketLine>>(emptyMap()) }
    var priceDraft by remember { mutableStateOf<Map<String, String>>(emptyMap()) }

    var tender by remember { mutableStateOf(RetailTenderMode.FULL) }
    var accountId by remember { mutableStateOf<String?>(null) }
    var partyId by remember { mutableStateOf<String?>(null) }
    var amountReceived by remember { mutableStateOf("") }
    var showCustomerPicker by remember { mutableStateOf(false) }
    var handedOver by remember { mutableStateOf(true) }
    var locationId by remember { mutableStateOf<String?>(null) }

    fun uomLabel(id: String?): String {
        if (id.isNullOrBlank()) return "pcs"
        val m = uoms.firstOrNull { it.uomId == id }
        return m?.code?.ifBlank { m.displayName } ?: m?.displayName ?: "pcs"
    }

    fun reloadCatalogue() {
        scope.launch {
            loading = true
            banner = null
            val catParent = selectedSubcategoryId ?: selectedCategoryId
            val prodResult = repo.searchProducts(
                companyId = companyId,
                momentId = momentId,
                q = query.trim().ifBlank { null },
                categoryId = catParent,
                status = "ACTIVE",
            )
            prodResult.onSuccess { products = it }
                .onFailure { banner = it.message ?: "Could not load products." }
            loading = false
        }
    }

    LaunchedEffect(companyId, momentId) {
        loading = true
        repo.searchCategories(companyId, momentId).onSuccess { categories = it }
        repo.listUoms(companyId).onSuccess { uoms = it }
        repo.listAccounts(companyId).onSuccess { list ->
            accounts = list
            accountId = list.firstOrNull {
                it.accountCode.equals("CASH", ignoreCase = true) ||
                    it.displayName?.contains("cash", ignoreCase = true) == true
            }?.companyAccountId ?: list.firstOrNull()?.companyAccountId
        }
        repo.searchLocations(companyId, momentId).onSuccess { list ->
            locations = list
            locationId = list.firstOrNull()?.locationId
        }
        repo.searchParties(companyId, momentId, role = "CUSTOMER").onSuccess { list ->
            customers = list
            walkIn = list.firstOrNull {
                it.displayName?.equals("Walk-in", ignoreCase = true) == true ||
                    it.displayName?.equals("Walk-in customer", ignoreCase = true) == true
            }
            if (walkIn == null) {
                // Retail counter cash sales need a walk-in party; seed once if missing.
                repo.postCommand(
                    commandType = "CreateCustomer",
                    companyId = companyId,
                    momentId = momentId,
                    payload = mapOf("displayName" to "Walk-in"),
                ).onSuccess {
                    repo.searchParties(companyId, momentId, role = "CUSTOMER").onSuccess { refreshed ->
                        customers = refreshed
                        walkIn = refreshed.firstOrNull {
                            it.displayName?.equals("Walk-in", ignoreCase = true) == true
                        }
                        partyId = walkIn?.partyId ?: partyId
                    }
                }
            } else {
                partyId = walkIn?.partyId
            }
        }
        reloadCatalogue()
    }

    LaunchedEffect(query, selectedCategoryId, selectedSubcategoryId) {
        reloadCatalogue()
    }

    val rootCategories = categories.filter { it.parentCategoryId.isNullOrBlank() }
    val subcategories = categories.filter { it.parentCategoryId == selectedCategoryId }
    val total = RetailFastSellEngine.basketTotal(basket)
    val currency = currencyCode.ifBlank { "INR" }

    Column(
        modifier
            .fillMaxSize()
            .background(UnifiedObsidian.Canvas),
    ) {
        Row(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f)) {
                Text(
                    "FAST SELL",
                    color = RetailAccent,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = PlusJakartaSans,
                )
                Text(
                    when (phase) {
                        RetailFastPhase.Catalogue -> "Counter sale"
                        RetailFastPhase.Checkout -> "Checkout"
                    },
                    color = UnifiedObsidian.TextPrimary,
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = PlusJakartaSans,
                )
            }
            MomentraSecondaryButton(
                label = if (phase == RetailFastPhase.Checkout) "Basket" else "Close",
                onClick = {
                    if (phase == RetailFastPhase.Checkout) {
                        phase = RetailFastPhase.Catalogue
                    } else {
                        onBack()
                    }
                },
            )
        }

        banner?.let {
            Text(
                it,
                color = Color(0xFFFFB4A8),
                modifier = Modifier.padding(horizontal = 16.dp),
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
            )
            Spacer(Modifier.height(8.dp))
        }
        toast?.let {
            Text(
                it,
                color = RetailAccent,
                modifier = Modifier.padding(horizontal = 16.dp),
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold,
            )
            Spacer(Modifier.height(8.dp))
        }

        when (phase) {
            RetailFastPhase.Catalogue -> {
                BasicTextField(
                    value = query,
                    onValueChange = { query = it },
                    singleLine = true,
                    cursorBrush = SolidColor(RetailAccent),
                    textStyle = TextStyle(
                        color = UnifiedObsidian.TextPrimary,
                        fontSize = 15.sp,
                        fontFamily = PlusJakartaSans,
                    ),
                    decorationBox = { inner ->
                        Box(
                            Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(UnifiedObsidian.Raised)
                                .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(14.dp))
                                .padding(horizontal = 14.dp, vertical = 12.dp),
                        ) {
                            if (query.isBlank()) {
                                Text("Search name or SKU", color = UnifiedObsidian.TextSecondary, fontFamily = PlusJakartaSans)
                            }
                            inner()
                        }
                    },
                )
                Spacer(Modifier.height(10.dp))
                LazyRow(
                    contentPadding = PaddingValues(horizontal = 16.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    item {
                        RetailChip(
                            label = "All",
                            selected = selectedCategoryId == null,
                            onClick = {
                                selectedCategoryId = null
                                selectedSubcategoryId = null
                            },
                        )
                    }
                    items(rootCategories, key = { it.categoryId }) { cat ->
                        RetailChip(
                            label = cat.displayName ?: "Category",
                            selected = selectedCategoryId == cat.categoryId,
                            onClick = {
                                selectedCategoryId = cat.categoryId
                                selectedSubcategoryId = null
                            },
                        )
                    }
                }
                if (subcategories.isNotEmpty()) {
                    Spacer(Modifier.height(8.dp))
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        items(subcategories, key = { it.categoryId }) { cat ->
                            RetailChip(
                                label = cat.displayName ?: "Sub",
                                selected = selectedSubcategoryId == cat.categoryId,
                                onClick = { selectedSubcategoryId = cat.categoryId },
                            )
                        }
                    }
                }
                Spacer(Modifier.height(10.dp))
                if (loading) {
                    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = RetailAccent, strokeWidth = 2.dp, modifier = Modifier.size(28.dp))
                    }
                } else {
                    LazyColumn(
                        modifier = Modifier.weight(1f),
                        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 4.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        if (products.isEmpty()) {
                            item {
                                Column(
                                    Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(16.dp))
                                        .background(UnifiedObsidian.Raised)
                                        .padding(16.dp),
                                ) {
                                    Text("No products yet", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold, fontFamily = PlusJakartaSans)
                                    Text(
                                        "Add products in Business essentials, then return to Fast Sell.",
                                        color = UnifiedObsidian.TextSecondary,
                                        fontFamily = PlusJakartaSans,
                                        fontSize = 13.sp,
                                    )
                                    Spacer(Modifier.height(10.dp))
                                    MomentraSecondaryButton(label = "Business essentials", onClick = onOpenMasterData)
                                }
                            }
                        }
                        items(products, key = { it.productId }) { product ->
                            val inBasket = basket[product.productId]
                            val knownPrice = RetailFastSellEngine.productUnitPrice(product)
                            val priceText = priceDraft[product.productId]
                                ?: knownPrice?.toPlainString()
                                ?: inBasket?.unitPrice?.toPlainString()
                                ?: ""
                            RetailProductRow(
                                product = product,
                                qty = inBasket?.quantity,
                                priceText = priceText,
                                onPriceChange = { priceDraft = priceDraft + (product.productId to it) },
                                onAdd = {
                                    val price = priceText.toBigDecimalOrNull()
                                        ?: knownPrice
                                        ?: inBasket?.unitPrice
                                    if (price == null || price < BigDecimal.ZERO) {
                                        banner = "Enter a unit price before adding."
                                        return@RetailProductRow
                                    }
                                    banner = null
                                    basket = RetailFastSellEngine.upsertLine(
                                        basket = basket,
                                        product = product,
                                        unitPrice = price,
                                        deltaQty = BigDecimal.ONE,
                                        uomLabel = uomLabel(product.baseUomId),
                                    )
                                },
                                onMinus = {
                                    val current = inBasket ?: return@RetailProductRow
                                    basket = RetailFastSellEngine.setQuantity(
                                        basket,
                                        product.productId,
                                        current.quantity.subtract(BigDecimal.ONE),
                                    )
                                },
                            )
                        }
                        item { Spacer(Modifier.height(88.dp)) }
                    }
                }
            }
            RetailFastPhase.Checkout -> {
                LazyColumn(
                    modifier = Modifier.weight(1f),
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    items(basket.values.toList(), key = { it.productId }) { line ->
                        Row(
                            Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(UnifiedObsidian.Raised)
                                .padding(12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Column(Modifier.weight(1f)) {
                                Text(line.productLabel, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold, fontFamily = PlusJakartaSans)
                                Text(
                                    "${line.quantity.toPlainString()} × ${TradingQuickAddEngine.formatMoney(line.unitPrice)}",
                                    color = UnifiedObsidian.TextSecondary,
                                    fontSize = 12.sp,
                                    fontFamily = PlusJakartaSans,
                                )
                            }
                            Text(
                                TradingQuickAddEngine.formatMoney(line.lineTotal),
                                color = UnifiedObsidian.TextPrimary,
                                fontWeight = FontWeight.Bold,
                                fontFamily = PlusJakartaSans,
                            )
                        }
                    }
                    item {
                        Text("Payment", color = RetailAccent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
                        Spacer(Modifier.height(6.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            RetailTenderMode.entries.forEach { mode ->
                                RetailChip(
                                    label = mode.label,
                                    selected = tender == mode,
                                    onClick = { tender = mode },
                                )
                            }
                        }
                    }
                    if (tender != RetailTenderMode.LATER) {
                        item {
                            Text("Account", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp, fontFamily = PlusJakartaSans)
                            Spacer(Modifier.height(6.dp))
                            accounts.forEach { acct ->
                                val selected = accountId == acct.companyAccountId
                                Text(
                                    acct.displayName ?: acct.accountCode ?: acct.companyAccountId,
                                    color = if (selected) RetailAccent else UnifiedObsidian.TextPrimary,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(if (selected) RetailAccent.copy(alpha = 0.12f) else UnifiedObsidian.Raised)
                                        .clickable { accountId = acct.companyAccountId }
                                        .padding(12.dp),
                                    fontFamily = PlusJakartaSans,
                                )
                                Spacer(Modifier.height(6.dp))
                            }
                        }
                    }
                    if (tender == RetailTenderMode.PARTIAL) {
                        item {
                            Text("Amount received", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp, fontFamily = PlusJakartaSans)
                            BasicTextField(
                                value = amountReceived,
                                onValueChange = { amountReceived = it },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                cursorBrush = SolidColor(RetailAccent),
                                textStyle = TextStyle(color = UnifiedObsidian.TextPrimary, fontFamily = PlusJakartaSans, fontSize = 16.sp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(UnifiedObsidian.Raised)
                                    .padding(12.dp),
                            )
                        }
                    }
                    item {
                        val walkInId = walkIn?.partyId
                        val usingWalkIn = partyId != null && partyId == walkInId && tender == RetailTenderMode.FULL
                        Text(
                            if (usingWalkIn) "Customer · Walk-in"
                            else customers.firstOrNull { it.partyId == partyId }?.displayName?.let { "Customer · $it" }
                                ?: "Customer · required for credit",
                            color = UnifiedObsidian.TextPrimary,
                            fontFamily = PlusJakartaSans,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(UnifiedObsidian.Raised)
                                .clickable { showCustomerPicker = !showCustomerPicker }
                                .padding(12.dp),
                        )
                        if (showCustomerPicker) {
                            Spacer(Modifier.height(6.dp))
                            customers.take(12).forEach { c ->
                                Text(
                                    c.displayName ?: c.partyId,
                                    color = UnifiedObsidian.TextPrimary,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable {
                                            partyId = c.partyId
                                            showCustomerPicker = false
                                        }
                                        .padding(vertical = 8.dp),
                                    fontFamily = PlusJakartaSans,
                                )
                            }
                        }
                    }
                    item {
                        Text(
                            if (handedOver) "✓ Products handed over now" else "○ Products handed over later",
                            color = if (handedOver) RetailAccent else UnifiedObsidian.TextPrimary,
                            fontFamily = PlusJakartaSans,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(UnifiedObsidian.Raised)
                                .clickable { handedOver = !handedOver }
                                .padding(12.dp),
                        )
                        Text(
                            if (handedOver) {
                                "Stock issue GATED until sale-linked SALE_ISSUE is approved — financial sale still posts."
                            } else {
                                "Stock unchanged until an approved issue path."
                            },
                            color = UnifiedObsidian.TextSecondary,
                            fontSize = 12.sp,
                            fontFamily = PlusJakartaSans,
                            modifier = Modifier.padding(top = 6.dp),
                        )
                        if (handedOver && locations.isNotEmpty()) {
                            Spacer(Modifier.height(8.dp))
                            Text("Counter location", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp, fontFamily = PlusJakartaSans)
                            locations.forEach { loc ->
                                val selected = locationId == loc.locationId
                                Text(
                                    loc.displayName ?: loc.locationId,
                                    color = if (selected) RetailAccent else UnifiedObsidian.TextPrimary,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(if (selected) RetailAccent.copy(alpha = 0.12f) else UnifiedObsidian.Raised)
                                        .clickable { locationId = loc.locationId }
                                        .padding(12.dp),
                                    fontFamily = PlusJakartaSans,
                                )
                                Spacer(Modifier.height(6.dp))
                            }
                        }
                    }
                    item { Spacer(Modifier.height(100.dp)) }
                }
            }
        }

        // Sticky footer
        Column(
            Modifier
                .fillMaxWidth()
                .background(UnifiedObsidian.Raised)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(
                    "${basket.size} item${if (basket.size == 1) "" else "s"}",
                    color = UnifiedObsidian.TextSecondary,
                    fontFamily = PlusJakartaSans,
                )
                Text(
                    "$currency ${TradingQuickAddEngine.formatMoney(total)}",
                    color = UnifiedObsidian.TextPrimary,
                    fontWeight = FontWeight.Bold,
                    fontFamily = PlusJakartaSans,
                )
            }
            if (phase == RetailFastPhase.Catalogue) {
                MomentraPrimaryButton(
                    label = if (basket.isEmpty()) "Basket empty" else "Checkout",
                    enabled = basket.isNotEmpty() && !saving,
                    onClick = {
                        toast = null
                        phase = RetailFastPhase.Checkout
                    },
                )
            } else {
                MomentraPrimaryButton(
                    label = if (saving) "Saving…" else "Save sale · Next customer",
                    enabled = !saving && basket.isNotEmpty(),
                    onClick = {
                        scope.launch {
                            banner = null
                            toast = null
                            val walkInAllowed = tender == RetailTenderMode.FULL && walkIn != null
                            val effectiveParty = partyId ?: walkIn?.partyId
                            val err = RetailFastSellEngine.validateCheckout(
                                basket = basket,
                                partyId = effectiveParty,
                                tender = tender,
                                amountReceived = amountReceived.toBigDecimalOrNull(),
                                accountId = accountId,
                                walkInAllowed = walkInAllowed,
                            )
                            if (err != null || effectiveParty.isNullOrBlank()) {
                                banner = err ?: "Select a customer."
                                return@launch
                            }
                            saving = true
                            val payload = RetailFastSellEngine.buildRecordSalePayload(
                                basket = basket,
                                partyId = effectiveParty,
                                currencyCode = currency,
                                tender = tender,
                                amountReceived = amountReceived.toBigDecimalOrNull(),
                                accountId = accountId,
                                handedOver = handedOver,
                                locationId = locationId,
                            )
                            val result = repo.postCommand(
                                commandType = "RecordSale",
                                companyId = companyId,
                                momentId = momentId,
                                payload = payload,
                                idempotencyKey = UUID.randomUUID().toString(),
                            )
                            saving = false
                            result.onSuccess {
                                basket = emptyMap()
                                priceDraft = emptyMap()
                                amountReceived = ""
                                tender = RetailTenderMode.FULL
                                partyId = walkIn?.partyId
                                phase = RetailFastPhase.Catalogue
                                toast = "Sale saved · Ready for next customer"
                            }.onFailure {
                                banner = it.message ?: "Sale failed. Basket kept."
                            }
                        }
                    },
                )
            }
        }
    }
}

private enum class RetailFastPhase { Catalogue, Checkout }

@Composable
private fun RetailChip(label: String, selected: Boolean, onClick: () -> Unit) {
    Text(
        label,
        color = if (selected) Color(0xFF041018) else UnifiedObsidian.TextPrimary,
        fontSize = 12.sp,
        fontWeight = FontWeight.SemiBold,
        fontFamily = PlusJakartaSans,
        modifier = Modifier
            .clip(RoundedCornerShape(999.dp))
            .background(if (selected) RetailAccent else UnifiedObsidian.Raised)
            .border(1.dp, if (selected) RetailAccent else UnifiedObsidian.Border, RoundedCornerShape(999.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 8.dp),
    )
}

@Composable
private fun RetailProductRow(
    product: BizProductDto,
    qty: BigDecimal?,
    priceText: String,
    onPriceChange: (String) -> Unit,
    onAdd: () -> Unit,
    onMinus: () -> Unit,
) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(UnifiedObsidian.Raised)
            .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(16.dp))
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Column(Modifier.weight(1f)) {
                Text(
                    product.displayName ?: "Product",
                    color = UnifiedObsidian.TextPrimary,
                    fontWeight = FontWeight.SemiBold,
                    fontFamily = PlusJakartaSans,
                )
                product.skuCode?.takeIf { it.isNotBlank() }?.let {
                    Text(it, color = UnifiedObsidian.TextSecondary, fontSize = 12.sp, fontFamily = PlusJakartaSans)
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                if (qty != null && qty > BigDecimal.ZERO) {
                    Text("−", color = UnifiedObsidian.TextPrimary, modifier = Modifier.clickable(onClick = onMinus).padding(8.dp), fontSize = 18.sp)
                    Text(qty.stripTrailingZeros().toPlainString(), color = RetailAccent, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
                }
                Text("+", color = Color(0xFF041018), modifier = Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .background(RetailAccent)
                    .clickable(onClick = onAdd)
                    .padding(horizontal = 12.dp, vertical = 6.dp), fontWeight = FontWeight.Bold)
            }
        }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Price", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp, fontFamily = PlusJakartaSans)
            BasicTextField(
                value = priceText,
                onValueChange = onPriceChange,
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                cursorBrush = SolidColor(RetailAccent),
                textStyle = TextStyle(color = UnifiedObsidian.TextPrimary, fontFamily = PlusJakartaSans, fontSize = 14.sp),
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(10.dp))
                    .background(UnifiedObsidian.Canvas)
                    .padding(horizontal = 10.dp, vertical = 8.dp),
            )
        }
    }
}
