package com.example.momentra.ui.business

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.BizCompanySummaryDto
import com.example.momentra.data.api.BizMembershipDto
import com.example.momentra.ui.designsystem.MomentraContextChrome
import com.example.momentra.ui.designsystem.MomentraContextField
import com.example.momentra.ui.designsystem.MomentraContextSheet
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian

private val BusinessChrome = MomentraContextChrome.Business

@Composable
fun BusinessWorkspaceCreateSheet(
    name: String,
    onName: (String) -> Unit,
    currency: String,
    onCurrency: (String) -> Unit,
    country: String,
    onCountry: (String) -> Unit,
    saving: Boolean,
    error: String?,
    onClose: () -> Unit,
    onSubmit: () -> Unit,
) {
    WorkspaceSheet(title = "Create company", onClose = onClose) {
        BusinessMuted("BUSINESS · COMPANY")
        BusinessH2("Give your business a home.")
        BusinessMuted("Persists through /v1/biz/companies. No local fixture success.")
        Spacer(Modifier.height(8.dp))
        MomentraContextField(label = "Company name", value = name, onChange = onName, placeholder = "e.g. Northwind Trading")
        MomentraContextField(label = "Base currency (ISO 4217)", value = currency, onChange = onCurrency, placeholder = "INR")
        MomentraContextField(label = "Country (ISO 3166-1 alpha-2)", value = country, onChange = onCountry, placeholder = "IN")
        error?.let {
            Spacer(Modifier.height(8.dp))
            Text(it, color = MomentraTokens.Business, fontSize = 12.sp)
        }
        Spacer(Modifier.height(12.dp))
        MomentraPrimaryButton(
            label = if (saving) "Creating…" else "Create company",
            enabled = name.isNotBlank() && !saving,
            loading = saving,
            onClick = onSubmit,
        )
        Spacer(Modifier.height(8.dp))
        MomentraSecondaryButton(label = "Cancel", onClick = onClose)
    }
}

@Composable
fun BusinessWorkspaceJoinSheet(
    code: String,
    onCode: (String) -> Unit,
    saving: Boolean,
    error: String?,
    onClose: () -> Unit,
    onSubmit: () -> Unit,
) {
    WorkspaceSheet(title = "Join company", onClose = onClose) {
        BusinessMuted("BUSINESS · INVITE")
        BusinessH2("Join with an invitation code.")
        BusinessMuted("Redeems /v1/biz/company-invites/{code}/accept. Roles come from the server.")
        Spacer(Modifier.height(8.dp))
        MomentraContextField(label = "Invitation code", value = code, onChange = onCode, placeholder = "8-character code")
        error?.let {
            Spacer(Modifier.height(8.dp))
            Text(it, color = MomentraTokens.Business, fontSize = 12.sp)
        }
        Spacer(Modifier.height(12.dp))
        MomentraPrimaryButton(
            label = if (saving) "Joining…" else "Accept invitation",
            enabled = code.isNotBlank() && !saving,
            loading = saving,
            onClick = onSubmit,
        )
        Spacer(Modifier.height(8.dp))
        MomentraSecondaryButton(label = "Cancel", onClick = onClose)
    }
}

@Composable
fun BusinessSwitcherSheet(
    companies: List<BizCompanySummaryDto>,
    selectedId: String?,
    onSelect: (String) -> Unit,
    onCreate: () -> Unit,
    onJoin: () -> Unit,
    onSettings: () -> Unit,
    onClose: () -> Unit,
) {
    WorkspaceSheet(title = "Company switcher", onClose = onClose) {
        BusinessMuted("BUSINESS · WORKSPACE")
        BusinessH2("One company. Many Moments.")
        BusinessMuted("Switching clears Moment selection, caches, and pending workspace forms.")
        Spacer(Modifier.height(8.dp))
        companies.forEach { company ->
            val on = company.companyId == selectedId
            Column(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(if (on) MomentraTokens.Business.copy(alpha = 0.16f) else UnifiedObsidian.Control)
                    .clickable { onSelect(company.companyId) }
                    .padding(14.dp),
            ) {
                Text(company.displayName ?: "Company", color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                Text(
                    listOfNotNull(company.status, company.viewerRoleCode, company.baseCurrencyCode).joinToString(" · "),
                    color = MomentraTokens.Muted,
                    fontSize = 12.sp,
                )
            }
            Spacer(Modifier.height(8.dp))
        }
        MomentraPrimaryButton(label = "Create another company", onClick = onCreate)
        Spacer(Modifier.height(8.dp))
        MomentraSecondaryButton(label = "Join company", onClick = onJoin)
        Spacer(Modifier.height(8.dp))
        MomentraSecondaryButton(label = "Company settings", onClick = onSettings)
    }
}

@Composable
fun BusinessSettingsSheet(
    company: BizCompanySummaryDto?,
    displayName: String,
    onDisplayName: (String) -> Unit,
    memberships: List<BizMembershipDto>,
    inviteCodeOnce: String?,
    saving: Boolean,
    error: String?,
    canAdmin: Boolean,
    onInvite: () -> Unit,
    onSave: () -> Unit,
    onClose: () -> Unit,
) {
    WorkspaceSheet(title = "Company settings", onClose = onClose) {
        BusinessMuted("COMPANY SETTINGS")
        BusinessH2(company?.displayName ?: "Company")
        BusinessMuted("Separate from global account settings. Unauthorized writes fail server-side.")
        Spacer(Modifier.height(8.dp))
        MomentraContextField(label = "Company profile name", value = displayName, onChange = onDisplayName)
        Text("Members", color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
        if (memberships.isEmpty()) {
            BusinessMuted("No membership rows loaded.")
        } else {
            memberships.forEach { m ->
                Text(
                    "${m.roleCode ?: "ROLE"} · ${m.status ?: "?"} · ${m.userId?.take(8) ?: m.membershipId.take(8)}…",
                    color = MomentraTokens.Muted,
                    fontSize = 12.sp,
                    fontFamily = PlusJakartaSans,
                )
            }
        }
        Spacer(Modifier.height(8.dp))
        Text("Operating preferences / tax / ownership transfer", color = MomentraTokens.Muted, fontSize = 12.sp)
        Text("Gated until settings contracts are fully bound — partial profile update only.", color = MomentraTokens.Muted, fontSize = 12.sp)
        inviteCodeOnce?.let {
            Spacer(Modifier.height(8.dp))
            Text("Invite code (shown once): $it", color = MomentraTokens.Business, fontSize = 13.sp)
        }
        error?.let {
            Spacer(Modifier.height(8.dp))
            Text(it, color = MomentraTokens.Business, fontSize = 12.sp)
        }
        Spacer(Modifier.height(12.dp))
        if (canAdmin) {
            MomentraPrimaryButton(label = if (saving) "Saving…" else "Save profile", enabled = !saving, loading = saving, onClick = onSave)
            Spacer(Modifier.height(8.dp))
            MomentraSecondaryButton(label = "Invite member (viewer)", onClick = onInvite)
        } else {
            BusinessMuted("Viewer/restricted roles cannot change company settings.")
        }
        Spacer(Modifier.height(8.dp))
        MomentraSecondaryButton(label = "Close", onClick = onClose)
    }
}

@Composable
private fun WorkspaceSheet(
    title: String,
    onClose: () -> Unit,
    content: @Composable ColumnScope.() -> Unit,
) {
    MomentraContextSheet(
        chrome = BusinessChrome,
        title = title,
        onClose = onClose,
        rise = true,
        imePad = true,
        content = content,
    )
}
