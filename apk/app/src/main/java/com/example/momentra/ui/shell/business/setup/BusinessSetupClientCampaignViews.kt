package com.example.momentra.ui.shell.business.setup

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.generated.BusinessTokens

/** Figma 5:33148 Client Campaign setup extras — lockstep with iOS `BusinessSetupClientCampaignViews`. */
object BusinessSetupClientCampaignViews {

    @Composable
    fun Badge(theme: BusinessSetupTheme, text: String) {
        Text(
            text = text,
            color = theme.accent,
            fontSize = 10.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = PlusJakartaSans,
            maxLines = 1,
            modifier = Modifier
                .clip(RoundedCornerShape(999.dp))
                .background(theme.accent.copy(alpha = 0.12f))
                .border(1.dp, theme.accent.copy(alpha = 0.5f), RoundedCornerShape(999.dp))
                .padding(horizontal = 10.dp, vertical = 4.dp),
        )
    }

    @Composable
    fun Avatar(theme: BusinessSetupTheme, initials: String) {
        Box(
            modifier = Modifier.size(36.dp).clip(CircleShape).background(theme.inset),
            contentAlignment = Alignment.Center,
        ) {
            Text(initials, color = theme.accent, fontSize = 12.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
        }
    }

    @Composable
    private fun TintedCard(theme: BusinessSetupTheme, content: @Composable RowScope.() -> Unit) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(theme.accent.copy(alpha = 0.08f))
                .border(1.dp, theme.accent.copy(alpha = 0.3f), RoundedCornerShape(14.dp))
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) { content() }
    }

    @Composable
    private fun TitleBlock(title: String, subtitle: String?, theme: BusinessSetupTheme, modifier: Modifier) {
        Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(title, color = BusinessTokens.Colors.TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            if (!subtitle.isNullOrBlank()) {
                Text(subtitle, color = theme.hint, fontSize = 12.sp, fontWeight = FontWeight.Medium, fontFamily = PlusJakartaSans, maxLines = 2)
            }
        }
    }

    @Composable
    fun ModeCard(theme: BusinessSetupTheme, initials: String, subtitle: String?, locked: Boolean) {
        TintedCard(theme) {
            if (initials.isNotEmpty()) Avatar(theme, initials)
            Row(modifier = Modifier.weight(1f)) {
                TitleBlock(BusinessSetupClientCampaign.TYPE_LABEL, subtitle, theme, Modifier.fillMaxWidth())
            }
            if (locked) Badge(theme, "Locked")
        }
    }

    @Composable
    fun OwnerCard(theme: BusinessSetupTheme, me: BusinessSetupTeamMember, companyName: String) {
        val title = if (me.name.isEmpty()) "You" else "${me.name} · You"
        val company = companyName.trim()
        val subtitle = if (company.isEmpty()) me.roleLabel else "${me.roleLabel} · $company"
        TintedCard(theme) {
            Avatar(theme, me.initials.ifEmpty { "Y" })
            Row(modifier = Modifier.weight(1f)) {
                TitleBlock(title, subtitle, theme, Modifier.fillMaxWidth())
            }
            if (me.isOwner) Badge(theme, "You are owner")
        }
    }

    @Composable
    fun Panel(theme: BusinessSetupTheme, title: String, content: @Composable ColumnScope.() -> Unit) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(theme.inset.copy(alpha = 0.85f))
                .border(1.dp, theme.accent.copy(alpha = 0.2f), RoundedCornerShape(14.dp))
                .padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text(title, color = theme.accent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            content()
        }
    }

    @Composable
    fun BodyLine(theme: BusinessSetupTheme, text: String) {
        Text(text, color = theme.hint, fontSize = 12.sp, fontFamily = PlusJakartaSans)
    }

    @Composable
    fun TeamList(theme: BusinessSetupTheme, title: String, members: List<BusinessSetupTeamMember>, pending: Int) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(theme.inset.copy(alpha = 0.85f))
                .border(1.dp, theme.accent.copy(alpha = 0.2f), RoundedCornerShape(14.dp))
                .padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(title, color = BusinessTokens.Colors.TextPrimary, fontSize = 13.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
                if (pending > 0) {
                    Text("$pending pending", color = theme.accent, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, fontFamily = PlusJakartaSans)
                }
            }
            members.forEach { TeamRow(theme, it) }
        }
    }

    @Composable
    private fun TeamRow(theme: BusinessSetupTheme, member: BusinessSetupTeamMember) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Avatar(theme, member.initials.ifEmpty { "?" })
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    member.name.ifEmpty { member.roleLabel },
                    color = BusinessTokens.Colors.TextPrimary,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold,
                    fontFamily = PlusJakartaSans,
                )
                Text(BusinessSetupClientCampaign.memberSubtitle(member), color = theme.hint, fontSize = 11.sp, fontFamily = PlusJakartaSans)
            }
            Text(
                if (member.isPending) "Pending" else "Active",
                color = if (member.isPending) theme.accent else BusinessTokens.Colors.SignalPositive,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = PlusJakartaSans,
            )
        }
    }

    @Composable
    fun MomentCard(theme: BusinessSetupTheme, title: String, line: String) {
        Panel(theme, "Moment") {
            Text(title, color = BusinessTokens.Colors.TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            BodyLine(theme, line)
        }
    }

    @Composable
    fun BeforeYouStartCard(theme: BusinessSetupTheme, channelsLine: String?, readiness: List<String>, ready: Boolean) {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Panel(theme, "Before you start") {
                if (channelsLine != null) BodyLine(theme, channelsLine)
                readiness.forEach { BodyLine(theme, it) }
                BodyLine(theme, BusinessSetupClientCampaign.PRIVACY_LINE)
            }
            if (ready) {
                Text(
                    "●  Ready to start",
                    color = BusinessTokens.Colors.SignalPositive,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = PlusJakartaSans,
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(BusinessTokens.Colors.SignalPositive.copy(alpha = 0.14f))
                        .padding(horizontal = 12.dp, vertical = 6.dp),
                )
            }
        }
    }

    @Composable
    fun GstToggleLink(theme: BusinessSetupTheme, collapsed: Boolean, onToggle: () -> Unit) {
        Text(
            if (collapsed) "Show GST setup" else "Hide GST setup",
            color = theme.accent,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            fontFamily = PlusJakartaSans,
            modifier = Modifier.clickable(onClick = onToggle),
        )
    }

    /** Content above a section's fields (mode card, owner card, Moment card, GST toggle). */
    @Composable
    fun SectionLead(
        theme: BusinessSetupTheme,
        sectionId: String,
        typeCode: String,
        values: Map<String, String>,
        teamMembers: List<BusinessSetupTeamMember>,
        titleValue: String,
        modeLocked: Boolean,
        gstCollapsed: Boolean,
        onToggleGst: () -> Unit,
    ) {
        if (sectionId == "gst") {
            GstToggleLink(theme, gstCollapsed, onToggleGst)
            return
        }
        if (!BusinessSetupClientCampaign.applies(typeCode)) return
        when (sectionId) {
            "basics" -> ModeCard(
                theme = theme,
                initials = BusinessSetupClientCampaign.modeInitials(values, titleValue),
                subtitle = BusinessSetupClientCampaign.modeSubtitle(values),
                locked = modeLocked,
            )
            "people" -> BusinessSetupClientCampaign.me(teamMembers)?.let { me ->
                OwnerCard(theme, me, values["companyName"].orEmpty())
            }
            "review" -> MomentCard(theme, titleValue, BusinessSetupClientCampaign.momentLine(values))
        }
    }

    /** Content below a section's fields (team list, no-approval panel, Before you start). */
    @Composable
    fun SectionFooter(
        theme: BusinessSetupTheme,
        sectionId: String,
        typeCode: String,
        values: Map<String, String>,
        teamMembers: List<BusinessSetupTeamMember>,
    ) {
        if (!BusinessSetupClientCampaign.applies(typeCode)) return
        val company = values["companyName"].orEmpty()
        when (sectionId) {
            "people" -> {
                val others = BusinessSetupClientCampaign.others(teamMembers)
                if (others.isNotEmpty()) {
                    TeamList(
                        theme = theme,
                        title = BusinessSetupClientCampaign.teamTitle(company),
                        members = others,
                        pending = BusinessSetupClientCampaign.pendingCount(teamMembers),
                    )
                }
                BusinessSetupClientCampaign.noApprovalText(BusinessSetupClientCampaign.me(teamMembers), company)
                    ?.let { text -> Panel(theme, "No approval to start") { BodyLine(theme, text) } }
            }
            "review" -> BeforeYouStartCard(
                theme = theme,
                channelsLine = BusinessSetupClientCampaign.channelsLine(values),
                readiness = BusinessSetupClientCampaign.readinessLines(values),
                ready = BusinessSetupClientCampaign.isReadyToStart(values),
            )
        }
    }
}
