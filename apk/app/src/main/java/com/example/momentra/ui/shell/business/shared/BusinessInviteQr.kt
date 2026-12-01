package com.example.momentra.ui.shell.business.shared

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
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
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import com.example.momentra.data.api.ApiClient
import com.example.momentra.data.api.CompanyInviteDto
import com.example.momentra.data.api.CompanyMemberDto
import com.example.momentra.data.api.MintCompanyInviteBody
import com.example.momentra.data.api.UpdateCompanyMemberRoleBody
import com.example.momentra.data.repository.BusinessSliceRepository
import com.example.momentra.ui.shell.empty.group.DeviceContact
import com.example.momentra.ui.shell.empty.group.generateInviteQrBitmap
import com.example.momentra.ui.shell.empty.group.inviteMessage
import com.example.momentra.ui.shell.empty.group.loadDeviceContacts
import com.example.momentra.ui.shell.empty.group.saveInviteQrToPhotos
import com.example.momentra.ui.shell.empty.group.sendInviteWhatsApp
import com.example.momentra.ui.shell.empty.group.shareInviteQr
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.RestaurantEmber
import com.example.momentra.ui.theme.RetailRose
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.UUID

val BusinessInviteRoles = listOf(
    "FINANCE" to "Finance",
    "APPROVER" to "Approver",
    "OPERATIONS_LEAD" to "Operations",
    "CONTRIBUTOR" to "Contributor",
)

fun businessInviteMembership(role: String): String =
    if (role == "FINANCE" || role == "APPROVER") "ADMIN" else "MEMBER"

fun businessInviteRoleLabel(role: String?): String =
    BusinessInviteRoles.firstOrNull { it.first == role }?.second
        ?: role?.lowercase()?.replace('_', ' ')?.replaceFirstChar { it.uppercase() }
        ?: "Member"

object CompanyJoinLink {
    private val SHORT = Regex("^[a-hj-np-z2-9]{8}$", RegexOption.IGNORE_CASE)
    private val INVITE_HOSTS = setOf(
        "momentra.tech",
        "www.momentra.tech",
        "momentra.app",
        "www.momentra.app",
        "momentra-v2.web.app",
    )

    fun displayPath(code: String): String =
        "https://momentra.tech/c/${code.trim().lowercase()}"

    fun qrPayload(code: String): String = displayPath(code)

    /** Prefer `/c/` company links; never treat `/j/` as company. */
    fun parse(raw: String?): String? {
        if (raw.isNullOrBlank()) return null
        val trimmed = raw.trim()
        extractFromSlashes(trimmed)?.let { return it }
        val uri = runCatching { android.net.Uri.parse(trimmed) }.getOrNull() ?: return null
        val scheme = uri.scheme?.lowercase().orEmpty()
        val host = uri.host?.lowercase().orEmpty()
        val segments = uri.pathSegments
        val candidate = when {
            scheme == "momentra" && (host == "c" || host == "company") ->
                segments.lastOrNull() ?: uri.getQueryParameter("code")
            host in INVITE_HOSTS &&
                segments.isNotEmpty() && (segments[0].equals("c", true) || segments[0].equals("company", true)) ->
                segments.getOrNull(1)
            scheme == "momentra" &&
                (segments.getOrNull(0).equals("c", true) || segments.getOrNull(0).equals("company", true)) ->
                segments.getOrNull(1)
            else -> null
        }
        return sanitize(candidate) ?: extractFromSlashes(trimmed)
    }

    private fun extractFromSlashes(raw: String): String? {
        val parts = raw.substringBefore('?').substringBefore('#').split('/')
        val marker = parts.indexOfFirst { it.equals("c", true) || it.equals("company", true) }
        if (marker >= 0) return sanitize(parts.getOrNull(marker + 1))
        return null
    }

    private fun sanitize(raw: String?): String? {
        val value = raw?.trim()?.lowercase()?.trim('/') ?: return null
        return value.takeIf { SHORT.matches(it) }
    }
}

/**
 * Invite & QR — Figma `RTL-MASTER · Invite & QR` `2506:29333` and
 * `RST-MASTER · Invite & QR` `2465:29655`.
 *
 * Every value here is real: the QR is drawn from a code minted by
 * `POST /v1/company/invites`, the link is whatever that endpoint returns, and the contact
 * list comes from the device. Until an invite exists the QR block says so instead of
 * drawing a placeholder.
 *
 * The frames show five role chips; the backend accepts only
 * `FINANCE | APPROVER | OPERATIONS_LEAD | CONTRIBUTOR`, so those four are the ones offered.
 */
internal data class InvitePalette(
    val accent: Color,
    val accentMuted: Color,
    val card: Color,
    val field: Color,
    val chip: Color,
    val chipStroke: Color,
    val divider: Color,
    val qrPlate: Color,
    val textPrimary: Color,
    val textBody: Color,
    val textMuted: Color,
    val textFaint: Color,
    val warning: Color,
    val negative: Color,
    /** Selected role chip fill; defaults to [accent]. SVC Figma uses lime. */
    val chipSelected: Color = accent,
    val chipSelectedInk: Color = textPrimary,
    val chipSelectedStroke: Color = accent,
)

internal val RoseInvitePalette = InvitePalette(
    accent = RetailRose.rose,
    accentMuted = RetailRose.roseMuted,
    card = RetailRose.cardSlate,
    field = RetailRose.field,
    chip = RetailRose.chip,
    chipStroke = Color(0xFF475569),
    divider = RetailRose.divider,
    qrPlate = RetailRose.cardSlate,
    textPrimary = RetailRose.textPrimary,
    textBody = RetailRose.textBody,
    textMuted = RetailRose.textMuted,
    textFaint = RetailRose.textFaint,
    warning = RetailRose.warning,
    negative = RetailRose.negative,
    /** Figma Invite Cashier chip: rose fill, dark ink, amber stroke. */
    chipSelected = RetailRose.rose,
    chipSelectedInk = RetailRose.field,
    chipSelectedStroke = RetailRose.amber,
)

internal val EmberInvitePalette = InvitePalette(
    accent = RestaurantEmber.ember,
    accentMuted = RestaurantEmber.gold,
    card = RestaurantEmber.card,
    field = RestaurantEmber.surfaceWell,
    chip = RestaurantEmber.chip,
    chipStroke = RestaurantEmber.chipStroke,
    divider = RestaurantEmber.divider,
    qrPlate = RestaurantEmber.surfaceWell,
    textPrimary = RestaurantEmber.textPrimary,
    textBody = RestaurantEmber.textBody,
    textMuted = RestaurantEmber.textMuted,
    textFaint = RestaurantEmber.textFaint,
    warning = RestaurantEmber.warning,
    negative = RestaurantEmber.negative,
)

/**
 * Consumer Service invite chips — Figma labels mapped onto the four backend
 * `operatingRole` codes. Therapist shares CONTRIBUTOR with Front desk at the API;
 * UI selection is by label so only one chip is active at a time.
 */
val ServiceInviteRoles = listOf(
    "FINANCE" to "Owner",
    "APPROVER" to "Manager",
    "OPERATIONS_LEAD" to "Stylist",
    "CONTRIBUTOR" to "Front desk",
    "CONTRIBUTOR" to "Therapist",
)

fun serviceInviteRoleAccess(roleCode: String): String = when (roleCode) {
    "FINANCE" ->
        "Owner → full access · reports, payouts and invites. The role you pick sets their access when they join"
    "APPROVER" ->
        "Manager → calendar, bookings, charges and approvals · no payouts. The role you pick sets their access when they join"
    "OPERATIONS_LEAD" ->
        "Stylist → own calendar, bookings & charge view · no reports or payouts. The role you pick sets their access when they join"
    else ->
        "Front desk / Therapist → bookings & walk-ins · no reports or payouts. The role you pick sets their access when they join"
}

/**
 * Retail invite chips — Figma `2506:29333` Owner / Manager / Cashier / Stock / Floor
 * mapped onto the four mintable `operatingRole` codes. Stock and Floor share
 * CONTRIBUTOR at the API; UI selection is by label.
 */
val RetailInviteRoles = listOf(
    "FINANCE" to "Owner",
    "APPROVER" to "Manager",
    "OPERATIONS_LEAD" to "Cashier",
    "CONTRIBUTOR" to "Stock",
    "CONTRIBUTOR" to "Floor",
)

fun retailInviteRoleAccess(roleCode: String): String = when (roleCode) {
    "FINANCE" ->
        "Access: Owner → full store · reports, payouts and invites. The role you pick sets their access when they join."
    "APPROVER" ->
        "Access: Manager → stock, orders, approvals · no payouts. The role you pick sets their access when they join."
    "OPERATIONS_LEAD" ->
        "Access: Cashier → POS, bills & returns · no reports or payouts. The role you pick sets their access when they join."
    else ->
        "Access: Stock / Floor → receive, count & floor ops · no reports or payouts. The role you pick sets their access when they join."
}

/**
 * Restaurant invite chips — Figma `2465:29655` Owner / Manager / Cashier / Kitchen / Waiter.
 * Kitchen and Waiter share CONTRIBUTOR at the API; UI selection is by label.
 */
val RestaurantInviteRoles = listOf(
    "FINANCE" to "Owner",
    "APPROVER" to "Manager",
    "OPERATIONS_LEAD" to "Cashier",
    "CONTRIBUTOR" to "Kitchen",
    "CONTRIBUTOR" to "Waiter",
)

fun restaurantInviteRoleAccess(roleCode: String, roleLabel: String = ""): String = when {
    roleCode == "FINANCE" ->
        "Access: Owner → full kitchen · reports, payouts and invites. The role you pick sets their access when they join."
    roleCode == "APPROVER" ->
        "Access: Manager → floor, menu, approvals · no payouts. The role you pick sets their access when they join."
    roleCode == "OPERATIONS_LEAD" || roleLabel.equals("Cashier", true) ->
        "Access: Cashier → POS, bills & KOT view · no reports or payouts. The role you pick sets their access when they join."
    roleLabel.equals("Kitchen", true) ->
        "Access: Kitchen → KOT pass & prep · no reports or payouts. The role you pick sets their access when they join."
    else ->
        "Access: Waiter → floor tickets & serve · no reports or payouts. The role you pick sets their access when they join."
}

/**
 * Marketing-Client invite chips — Figma `MKT-MASTER · Invite & QR` `2569:29329`
 * Owner / Manager / Account lead / Media buyer / Creative. Codes stay the four
 * mintable `operatingRole` values; Media buyer and Creative share CONTRIBUTOR.
 */
val MarketingClientInviteRoles = listOf(
    "FINANCE" to "Owner",
    "APPROVER" to "Manager",
    "OPERATIONS_LEAD" to "Account lead",
    "CONTRIBUTOR" to "Media buyer",
    "CONTRIBUTOR" to "Creative",
)

fun marketingClientInviteRoleAccess(roleCode: String): String = when (roleCode) {
    "FINANCE" ->
        "Owner → full campaign · reports, payouts and invites. The role you pick sets their access when they join"
    "APPROVER" ->
        "Manager → spend, approvals and delivery · no payouts. The role you pick sets their access when they join"
    "OPERATIONS_LEAD" ->
        "Account lead → campaigns, delivery & QC · no payouts or pricing. The role you pick sets their access when they join"
    else ->
        "Media buyer / Creative → media & creative work · no payouts or pricing. The role you pick sets their access when they join"
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun BusinessInviteQr(
    momentId: String?,
    title: String,
    role: String?,
    palette: InvitePalette,
    iconRes: Int? = null,
    noun: String = "store",
    onError: (String) -> Unit,
    roles: List<Pair<String, String>> = BusinessInviteRoles,
    roleAccess: (String) -> String = { inviteRoleAccess(it) },
    showIntroHeader: Boolean = true,
    defaultRoleCode: String = "OPERATIONS_LEAD",
) {
    val context = LocalContext.current
    val density = LocalDensity.current
    val scope = rememberCoroutineScope()
    var companyId by remember(momentId) { mutableStateOf<String?>(null) }
    var roleCode by remember { mutableStateOf(defaultRoleCode) }
    var roleLabel by remember {
        mutableStateOf(roles.firstOrNull { it.first == defaultRoleCode }?.second ?: roles.firstOrNull()?.second.orEmpty())
    }
    var invite by remember { mutableStateOf<CompanyInviteDto?>(null) }
    var minting by remember { mutableStateOf(false) }
    var mintError by remember { mutableStateOf<String?>(null) }
    var copied by remember { mutableStateOf(false) }
    var saved by remember { mutableStateOf(false) }
    var query by remember { mutableStateOf("") }
    var contacts by remember { mutableStateOf<List<DeviceContact>>(emptyList()) }
    var members by remember { mutableStateOf<List<CompanyMemberDto>>(emptyList()) }
    var membersLoading by remember { mutableStateOf(false) }
    var busyMembershipId by remember { mutableStateOf<String?>(null) }
    var memberRoleError by remember { mutableStateOf<String?>(null) }
    var hasContacts by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CONTACTS) ==
                PackageManager.PERMISSION_GRANTED,
        )
    }

    val canInvite = role == "OWNER_ADMIN"
    val displayName = title.takeIf { it.isNotBlank() } ?: "this $noun"
    val momentTitle = title.takeIf { it.isNotBlank() }

    suspend fun refreshMembers(id: String) {
        membersLoading = true
        runCatching { ApiClient.apiService.listCompanyMembers(id).data.members }
            .onSuccess { members = it }
            .onFailure { /* keep prior roster */ }
        membersLoading = false
    }

    LaunchedEffect(momentId) {
        if (momentId.isNullOrBlank()) return@LaunchedEffect
        runCatching {
            ApiClient.apiService.listBusinessMoments(limit = 50).data.items
                .firstOrNull { it.momentId == momentId }?.companyId
        }.onSuccess { companyId = it }.onFailure { companyId = null }
    }

    LaunchedEffect(companyId) {
        val id = companyId ?: return@LaunchedEffect
        refreshMembers(id)
    }

    LaunchedEffect(companyId, roleCode) {
        val id = companyId ?: return@LaunchedEffect
        if (!canInvite) return@LaunchedEffect
        minting = true
        mintError = null
        runCatching {
            ApiClient.apiService.mintCompanyInvite(
                idempotencyKey = UUID.randomUUID().toString(),
                body = MintCompanyInviteBody(
                    companyId = id,
                    membershipType = businessInviteMembership(roleCode),
                    operatingRole = roleCode,
                    title = momentTitle,
                ),
            ).data
        }.fold(
            onSuccess = {
                invite = it
                copied = false
                saved = false
                refreshMembers(id)
            },
            onFailure = { if (invite == null) mintError = it.message ?: "Could not mint an invite" },
        )
        minting = false
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission(),
    ) { granted -> hasContacts = granted }

    LaunchedEffect(Unit) {
        if (!hasContacts) permissionLauncher.launch(Manifest.permission.READ_CONTACTS)
    }
    LaunchedEffect(hasContacts) {
        if (hasContacts) contacts = withContext(Dispatchers.IO) { loadDeviceContacts(context) }
    }

    // Always /c/{code} — never trust API invitePath if a stale build returned /j/.
    val inviteCode = invite?.inviteCode?.takeIf { it.isNotBlank() }
    val invitePath = inviteCode?.let { CompanyJoinLink.displayPath(it) }
    val qrSizePx = with(density) { 168.dp.roundToPx() }
    val qrBitmap = remember(inviteCode, qrSizePx) {
        inviteCode?.let { generateInviteQrBitmap(CompanyJoinLink.qrPayload(it), qrSizePx) }
    }
    val shareBody = invitePath?.let { inviteMessage(displayName, it) }
    val shown = contacts
        .filter {
            val q = query.trim()
            q.isEmpty() ||
                it.name.contains(q, ignoreCase = true) ||
                it.subtitle.contains(q, ignoreCase = true) ||
                it.email?.contains(q, ignoreCase = true) == true ||
                it.phone?.contains(q, ignoreCase = true) == true
        }
        .let { if (query.isBlank()) it.take(6) else it.take(20) }

    // Header card (optional — masters sheets supply their own Figma title)
    if (showIntroHeader) {
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(palette.card)
                .border(1.dp, palette.accent.copy(alpha = 0.22f), RoundedCornerShape(16.dp))
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                if (iconRes != null) {
                    Box(
                        Modifier
                            .size(36.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(palette.accent.copy(alpha = 0.16f))
                            .border(1.dp, palette.accent.copy(alpha = 0.45f), RoundedCornerShape(12.dp)),
                        contentAlignment = Alignment.Center,
                    ) {
                        androidx.compose.material3.Icon(
                            androidx.compose.ui.res.painterResource(iconRes),
                            contentDescription = null,
                            tint = palette.accent,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                }
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        "Invite the team",
                        color = palette.textPrimary,
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.Bold,
                        fontSize = 16.sp,
                        maxLines = 1,
                    )
                    Text(
                        "$displayName · ${businessInviteRoleLabel(role)} · invite grants a role",
                        color = palette.accentMuted,
                        fontFamily = PlusJakartaSans,
                        fontSize = 11.sp,
                        maxLines = 2,
                    )
                }
                if (!canInvite) {
                    Text(
                        "Owner only",
                        color = palette.warning,
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.Bold,
                        fontSize = 10.sp,
                        maxLines = 1,
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(palette.warning.copy(alpha = 0.16f))
                            .padding(horizontal = 9.dp, vertical = 4.dp),
                    )
                }
            }
        }
    }

    // Roles
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(
            "ROLE FOR THE INVITE",
            color = palette.textFaint,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 10.sp,
            letterSpacing = 0.6.sp,
        )
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
            modifier = Modifier.fillMaxWidth(),
        ) {
            roles.forEach { (code, label) ->
                val on = label == roleLabel
                Text(
                    label,
                    color = if (on) palette.chipSelectedInk else palette.textFaint,
                    fontFamily = PlusJakartaSans,
                    fontWeight = if (on) FontWeight.Bold else FontWeight.Medium,
                    fontSize = 12.sp,
                    maxLines = 1,
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(if (on) palette.chipSelected else palette.chip)
                        .border(1.dp, if (on) palette.chipSelectedStroke else palette.chipStroke, CircleShape)
                        .clickable(enabled = canInvite) {
                            roleCode = code
                            roleLabel = label
                        }
                        .padding(horizontal = 10.dp, vertical = 7.dp),
                )
            }
        }
        Text(
            "Access: ${roleAccess(roleCode)}.",
            color = palette.textFaint,
            fontFamily = PlusJakartaSans,
            fontSize = 11.sp,
        )
        mintError?.let {
            Text(it, color = palette.negative, fontFamily = PlusJakartaSans, fontSize = 11.sp)
        }
    }

    if (canInvite) {
        TextField(
            value = query,
            onValueChange = { query = it },
            placeholder = {
                Text(
                    "Search contacts, email or phone",
                    color = palette.textFaint,
                    fontFamily = PlusJakartaSans,
                    fontSize = 11.sp,
                )
            },
            singleLine = true,
            colors = TextFieldDefaults.colors(
                focusedContainerColor = palette.field,
                unfocusedContainerColor = palette.field,
                focusedIndicatorColor = palette.accent.copy(alpha = 0.55f),
                unfocusedIndicatorColor = palette.chipStroke,
                cursorColor = palette.accent,
                focusedTextColor = palette.textPrimary,
                unfocusedTextColor = palette.textPrimary,
            ),
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.fillMaxWidth(),
        )

        Text(
            "FROM YOUR CONTACTS",
            color = palette.textFaint,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 10.sp,
            letterSpacing = 0.6.sp,
        )
        when {
            !hasContacts -> Text(
                "Contacts access is off. Share the invite link instead — it works the same.",
                color = palette.textBody,
                fontFamily = PlusJakartaSans,
                fontSize = 11.sp,
            )
            shown.isEmpty() -> Text(
                if (contacts.isEmpty()) {
                    "No contacts on this device. Share the link or the QR below."
                } else {
                    "No contact matches that search."
                },
                color = palette.textBody,
                fontFamily = PlusJakartaSans,
                fontSize = 11.sp,
            )
            else -> Column(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(palette.field)
                    .padding(horizontal = 10.dp),
            ) {
                shown.forEachIndexed { index, person ->
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .padding(vertical = 9.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Box(
                            Modifier
                                .size(32.dp)
                                .clip(CircleShape)
                                .background(palette.accent.copy(alpha = 0.16f)),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                person.name.split(" ")
                                    .take(2)
                                    .mapNotNull { it.firstOrNull()?.uppercase() }
                                    .joinToString("")
                                    .ifBlank { "?" },
                                color = palette.accentMuted,
                                fontFamily = PlusJakartaSans,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                            )
                        }
                        Column(Modifier.weight(1f)) {
                            Text(
                                person.name.ifBlank { "Unnamed contact" },
                                color = palette.textPrimary,
                                fontFamily = PlusJakartaSans,
                                fontWeight = FontWeight.Medium,
                                fontSize = 13.sp,
                                maxLines = 1,
                            )
                            Text(
                                person.subtitle,
                                color = palette.textMuted,
                                fontFamily = PlusJakartaSans,
                                fontSize = 11.sp,
                                maxLines = 1,
                            )
                        }
                        Text(
                            "Send",
                            color = if (shareBody == null) palette.textFaint else palette.accent,
                            fontFamily = PlusJakartaSans,
                            fontWeight = FontWeight.Bold,
                            fontSize = 11.sp,
                            modifier = Modifier
                                .clip(CircleShape)
                                .border(
                                    1.dp,
                                    if (shareBody == null) palette.chipStroke else palette.accent.copy(alpha = 0.55f),
                                    CircleShape,
                                )
                                .clickable(enabled = shareBody != null) {
                                    shareBody?.let { sendInviteWhatsApp(context, person.phone, it) }
                                }
                                .padding(horizontal = 10.dp, vertical = 6.dp),
                        )
                    }
                    if (index < shown.lastIndex) {
                        Box(Modifier.fillMaxWidth().height(1.dp).background(palette.divider))
                    }
                }
            }
        }

        Text(
            "OR SHARE INVITE LINK",
            color = palette.textFaint,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 10.sp,
            letterSpacing = 0.6.sp,
        )
        when {
            minting && invite == null -> CircularProgressIndicator(
                modifier = Modifier.size(18.dp),
                color = palette.accent,
                strokeWidth = 2.dp,
            )
            invitePath != null -> Row(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(palette.field)
                    .padding(horizontal = 10.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(
                    invitePath,
                    color = palette.accentMuted,
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 12.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f),
                )
                Text(
                    if (copied) "Copied" else "Copy",
                    color = palette.accent,
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.Bold,
                    fontSize = 11.sp,
                    modifier = Modifier
                        .clip(CircleShape)
                        .border(1.dp, palette.accent.copy(alpha = 0.55f), CircleShape)
                        .clickable {
                            val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                            clipboard.setPrimaryClip(ClipData.newPlainText("invite", invitePath))
                            copied = true
                        }
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                )
            }
            companyId == null -> Text(
                "This $noun is not linked to a company yet, so there is nothing to invite into.",
                color = palette.textBody,
                fontFamily = PlusJakartaSans,
                fontSize = 11.sp,
            )
        }

        Text(
            "OR SCAN TO JOIN",
            color = palette.textFaint,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 10.sp,
            letterSpacing = 0.6.sp,
        )
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(palette.qrPlate)
                .border(1.dp, palette.accent.copy(alpha = 0.4f), RoundedCornerShape(16.dp))
                .padding(12.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            if (qrBitmap != null) {
                Image(
                    bitmap = qrBitmap.asImageBitmap(),
                    contentDescription = "Invite QR",
                    modifier = Modifier
                        .size(168.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(Color.White)
                        .padding(10.dp),
                )
            } else {
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(palette.field)
                        .border(1.dp, palette.chipStroke, RoundedCornerShape(12.dp))
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    Text(
                        "QR code needs an invite token",
                        color = palette.textPrimary,
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.Medium,
                        fontSize = 13.sp,
                    )
                    Text(
                        "The QR is drawn from the minted invite code — never from a placeholder.",
                        color = palette.textBody,
                        fontFamily = PlusJakartaSans,
                        fontSize = 11.sp,
                    )
                }
            }
            Text(
                "$displayName · joins as ${roleLabel.ifBlank { businessInviteRoleLabel(invite?.operatingRole ?: roleCode) }} by default",
                color = palette.textMuted,
                fontFamily = PlusJakartaSans,
                fontSize = 10.sp,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                InviteOutlineAction(
                    title = if (saved) "Saved" else "Save to Photos",
                    enabled = qrBitmap != null,
                    palette = palette,
                ) {
                    val bitmap = qrBitmap ?: return@InviteOutlineAction
                    if (saveInviteQrToPhotos(context, bitmap)) {
                        saved = true
                    } else {
                        onError("Could not save the QR to Photos")
                    }
                }
                InviteOutlineAction("Share QR", enabled = qrBitmap != null, palette = palette) {
                    val bitmap = qrBitmap ?: return@InviteOutlineAction
                    shareInviteQr(context, bitmap, invitePath ?: "")
                }
            }
        }

        val activeMembers = members.filter { it.status.equals("ACTIVE", ignoreCase = true) }
        if (membersLoading && activeMembers.isEmpty()) {
            CircularProgressIndicator(
                color = palette.accent,
                modifier = Modifier.size(22.dp),
                strokeWidth = 2.dp,
            )
        } else if (activeMembers.isNotEmpty()) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    "Members (${activeMembers.size})",
                    color = palette.textMuted,
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.Bold,
                    fontSize = 11.sp,
                    letterSpacing = 0.4.sp,
                )
                activeMembers.forEach { member ->
                    BusinessInviteMemberRow(
                        member = member,
                        palette = palette,
                        roles = roles,
                        canEditRole = canInvite &&
                            !member.membershipType.equals("OWNER", ignoreCase = true),
                        busy = busyMembershipId == member.membershipId,
                        onRoleChange = { nextRole ->
                            val id = companyId ?: return@BusinessInviteMemberRow
                            scope.launch {
                                busyMembershipId = member.membershipId
                                memberRoleError = null
                                runCatching {
                                    ApiClient.apiService.updateCompanyMemberRole(
                                        companyId = id,
                                        membershipId = member.membershipId,
                                        idempotencyKey = UUID.randomUUID().toString(),
                                        body = UpdateCompanyMemberRoleBody(operatingRole = nextRole),
                                    ).data
                                }.fold(
                                    onSuccess = {
                                        busyMembershipId = null
                                        refreshMembers(id)
                                    },
                                    onFailure = {
                                        busyMembershipId = null
                                        memberRoleError = it.message ?: "Could not update role"
                                    },
                                )
                            }
                        },
                    )
                }
                memberRoleError?.let { err ->
                    Text(
                        err,
                        color = palette.negative,
                        fontSize = 12.sp,
                        fontFamily = PlusJakartaSans,
                    )
                }
            }
        }
    } else {
        Text(
            "Invites are owner-only. Ask the owner or an admin for the link — no role is granted without them.",
            color = palette.textBody,
            fontFamily = PlusJakartaSans,
            fontSize = 11.sp,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(palette.field)
                .border(1.dp, palette.chipStroke, RoundedCornerShape(12.dp))
                .padding(14.dp),
        )
    }

    Text(
        "Invite grants a role and its access. Joining ≠ approval ≠ payment.",
        color = palette.textBody,
        fontFamily = PlusJakartaSans,
        fontSize = 11.sp,
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(palette.accent.copy(alpha = 0.10f))
            .border(1.dp, palette.accent.copy(alpha = 0.35f), RoundedCornerShape(10.dp))
            .padding(10.dp),
    )
}

internal fun inviteRoleAccess(role: String, distribution: Boolean = false): String =
    if (distribution) {
        when (role) {
            "FINANCE" -> "money, settlements and finance boards"
            "APPROVER" -> "warehouse stock, GRNs and holds"
            "OPERATIONS_LEAD" -> "routes, dispatches, dealers and orders"
            else -> "records route activity; money waits for approval"
        }
    } else {
        when (role) {
            "FINANCE" -> "money, payments and finance boards"
            "APPROVER" -> "approves money and stock adjustments"
            "OPERATIONS_LEAD" -> "sales, stock, purchases and orders"
            else -> "records activity; money waits for approval"
        }
    }

/** Default shell palette — trading green, same accent as iOS `BusinessInviteQrView`. */
internal val TradingInvitePalette = InvitePalette(
    accent = Color(0xFF0FBA82),
    accentMuted = Color(0xFF0FBA82).copy(alpha = 0.35f),
    card = Color(0xFF12161F),
    field = Color(0xFF12171F),
    chip = Color(0xFF1A2030),
    chipStroke = Color.White.copy(alpha = 0.18f),
    divider = Color.White.copy(alpha = 0.12f),
    qrPlate = Color(0xFF12171F),
    textPrimary = Color.White,
    textBody = Color.White.copy(alpha = 0.85f),
    textMuted = Color.White.copy(alpha = 0.55f),
    textFaint = Color.White.copy(alpha = 0.42f),
    warning = Color(0xFFF5B83D),
    negative = Color(0xFFF87171),
)

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun BusinessInviteMemberRow(
    member: CompanyMemberDto,
    palette: InvitePalette,
    roles: List<Pair<String, String>>,
    canEditRole: Boolean,
    busy: Boolean,
    onRoleChange: (String) -> Unit,
) {
    val name = member.displayName?.takeIf { it.isNotBlank() }
        ?: if (member.isSelf == true) "You" else "Member"
    val selectedRole = member.operatingRole?.takeIf { it.isNotBlank() }?.uppercase()
    val roleLabel = selectedRole?.let { code ->
        roles.firstOrNull { it.first.equals(code, ignoreCase = true) }?.second
            ?: businessInviteRoleLabel(code)
    } ?: member.membershipType.replace('_', ' ').lowercase().replaceFirstChar { it.titlecase() }
    val active = member.status.equals("ACTIVE", ignoreCase = true)
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(8.dp))
            .background(palette.field)
            .border(1.dp, palette.chipStroke, RoundedCornerShape(8.dp))
            .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(28.dp)
                    .clip(CircleShape)
                    .background(palette.accent.copy(alpha = 0.2f)),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    name.trim().firstOrNull()?.uppercaseChar()?.toString() ?: "?",
                    color = palette.accent,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = PlusJakartaSans,
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    name,
                    color = palette.textPrimary,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 13.sp,
                    fontFamily = PlusJakartaSans,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(
                    roleLabel,
                    color = palette.textMuted,
                    fontSize = 11.sp,
                    fontFamily = PlusJakartaSans,
                )
            }
            Text(
                if (active) "Active" else member.status.replaceFirstChar { it.titlecase() },
                color = if (active) palette.accent else palette.warning,
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold,
                fontFamily = PlusJakartaSans,
                modifier = Modifier
                    .clip(RoundedCornerShape(999.dp))
                    .background(
                        if (active) palette.accent.copy(alpha = 0.12f) else palette.warning.copy(alpha = 0.12f),
                    )
                    .padding(horizontal = 8.dp, vertical = 4.dp),
            )
        }
        if (canEditRole) {
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                roles.forEach { (code, label) ->
                    val selected = selectedRole == code.uppercase()
                    Text(
                        label,
                        color = if (selected) palette.textPrimary else palette.textMuted,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        fontFamily = PlusJakartaSans,
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(
                                if (selected) palette.accent.copy(alpha = 0.25f) else palette.chip,
                            )
                            .border(
                                1.dp,
                                if (selected) palette.accent else palette.chipStroke,
                                RoundedCornerShape(999.dp),
                            )
                            .then(
                                if (!busy && !selected) {
                                    Modifier.clickable { onRoleChange(code) }
                                } else {
                                    Modifier
                                },
                            )
                            .padding(horizontal = 12.dp, vertical = 6.dp),
                    )
                }
            }
        }
    }
}

/** Shell moment-switcher invite — resolves operating role then hosts [BusinessInviteQr]. */
@Composable
fun BusinessShellInviteSheet(
    momentId: String,
    title: String,
    modifier: Modifier = Modifier,
) {
    var viewerRole by remember(momentId) {
        mutableStateOf(OperatingProjectionCache.peek(momentId)?.role)
    }
    LaunchedEffect(momentId) {
        if (!viewerRole.isNullOrBlank()) return@LaunchedEffect
        BusinessSliceRepository().getOperating(momentId).onSuccess {
            OperatingProjectionCache.put(momentId, it)
            viewerRole = it.role
        }
    }
    Column(
        modifier = modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp)
            .padding(bottom = 28.dp),
    ) {
        Text(
            "Invite team",
            color = TradingInvitePalette.textPrimary,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 18.sp,
            modifier = Modifier.padding(top = 8.dp, bottom = 12.dp),
        )
        BusinessInviteQr(
            momentId = momentId,
            title = title,
            role = viewerRole,
            palette = TradingInvitePalette,
            noun = "moment",
            onError = { },
            showIntroHeader = true,
        )
    }
}

@Composable
private fun InviteOutlineAction(
    title: String,
    enabled: Boolean,
    palette: InvitePalette,
    onClick: () -> Unit,
) {
    Text(
        title,
        color = if (enabled) palette.accent else palette.textFaint,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.Bold,
        fontSize = 12.sp,
        modifier = Modifier
            .clip(RoundedCornerShape(12.dp))
            .border(
                1.dp,
                if (enabled) palette.accent.copy(alpha = 0.55f) else palette.chipStroke,
                RoundedCornerShape(12.dp),
            )
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 10.dp),
    )
}
