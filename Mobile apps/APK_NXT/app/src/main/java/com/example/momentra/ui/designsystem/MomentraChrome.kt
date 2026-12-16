package com.example.momentra.ui.designsystem

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.momentra.ui.theme.MasterTokens
import com.example.momentra.ui.theme.PlusJakartaSans

@Composable
fun MomentraSectionHeading(
    title: String,
    modifier: Modifier = Modifier,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null,
) {
    val colors = LocalDesignSystemColors.current
    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            title,
            color = colors.textPrimary,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = MasterTokens.Type.BodyLarge,
        )
        if (actionLabel != null && onAction != null) {
            Text(
                actionLabel,
                color = colors.accent,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Medium,
                fontSize = MasterTokens.Type.Label,
                modifier = Modifier
                    .clickable(onClick = onAction)
                    .semantics { contentDescription = actionLabel },
            )
        }
    }
}

@Composable
fun MomentraMasterTopBar(
    modifier: Modifier = Modifier,
    leading: (@Composable () -> Unit)? = null,
    trailing: @Composable RowScope.() -> Unit = {},
) {
    val colors = LocalDesignSystemColors.current
    Row(
        modifier = modifier
            .fillMaxWidth()
            .height(MasterTokens.Chrome.TopBarMinHeight)
            .background(colors.canvas)
            .padding(horizontal = MasterTokens.Space.S3),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Box(Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
            leading?.invoke()
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), content = trailing)
    }
}

@Composable
fun MomentraContextSelector(
    options: List<Pair<String, Boolean>>,
    onSelect: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = LocalDesignSystemColors.current
    Row(
        modifier = modifier
            .fillMaxWidth()
            .height(MasterTokens.Chrome.ContextSwitcherMinHeight)
            .clip(RoundedCornerShape(MasterTokens.Radius.Pill))
            .background(colors.panel)
            .border(1.dp, colors.border, RoundedCornerShape(MasterTokens.Radius.Pill))
            .padding(3.dp),
        horizontalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        options.forEach { (label, active) ->
            Box(
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(MasterTokens.Radius.Pill))
                    .background(if (active) colors.accent else androidx.compose.ui.graphics.Color.Transparent)
                    .clickable { onSelect(label) }
                    .padding(vertical = 6.dp)
                    .semantics { contentDescription = "Context $label" },
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    label,
                    color = if (active) colors.onAccent else colors.textSecondary,
                    fontFamily = PlusJakartaSans,
                    fontWeight = if (active) FontWeight.SemiBold else FontWeight.Medium,
                    fontSize = MasterTokens.Type.Label,
                )
            }
        }
    }
}

@Composable
fun MomentraBottomNavBar(
    items: List<Triple<String, String, Boolean>>,
    accent: androidx.compose.ui.graphics.Color,
    onSelect: (String) -> Unit,
    modifier: Modifier = Modifier,
    centerAction: (@Composable () -> Unit)? = null,
) {
    val colors = LocalDesignSystemColors.current
    NavigationBar(
        modifier = modifier.fillMaxWidth(),
        containerColor = colors.panel,
    ) {
        items.take(2).forEach { (id, label, selected) ->
            NavigationBarItem(
                selected = selected,
                onClick = { onSelect(id) },
                icon = {
                    MomentraCatalogueIcon(
                        id = id,
                        contentDescription = null,
                        tint = if (selected) accent else colors.textSecondary,
                        size = 22.dp,
                    )
                },
                label = {
                    Text(
                        label,
                        color = if (selected) colors.textPrimary else colors.textSecondary,
                        fontFamily = PlusJakartaSans,
                        fontSize = MasterTokens.Type.Label,
                    )
                },
                colors = NavigationBarItemDefaults.colors(
                    indicatorColor = accent.copy(alpha = 0.15f),
                    selectedIconColor = accent,
                    selectedTextColor = colors.textPrimary,
                    unselectedIconColor = colors.textSecondary,
                    unselectedTextColor = colors.textSecondary,
                ),
            )
        }

        if (centerAction != null) {
            Box(
                modifier = Modifier
                    .weight(1f),
                contentAlignment = Alignment.Center,
            ) {
                centerAction()
            }
        }

        items.drop(2).forEach { (id, label, selected) ->
            NavigationBarItem(
                selected = selected,
                onClick = { onSelect(id) },
                icon = {
                    MomentraCatalogueIcon(
                        id = id,
                        contentDescription = null,
                        tint = if (selected) accent else colors.textSecondary,
                        size = 22.dp,
                    )
                },
                label = {
                    Text(
                        label,
                        color = if (selected) colors.textPrimary else colors.textSecondary,
                        fontFamily = PlusJakartaSans,
                        fontSize = MasterTokens.Type.Label,
                    )
                },
                colors = NavigationBarItemDefaults.colors(
                    indicatorColor = accent.copy(alpha = 0.15f),
                    selectedIconColor = accent,
                    selectedTextColor = colors.textPrimary,
                    unselectedIconColor = colors.textSecondary,
                    unselectedTextColor = colors.textSecondary,
                ),
            )
        }
    }
}

@Composable
fun MomentraSettingsAction(
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = LocalDesignSystemColors.current
    Box(
        modifier = modifier
            .size(MasterTokens.Chrome.TopActionCircle)
            .clip(CircleShape)
            .background(colors.panel)
            .border(1.dp, colors.border, CircleShape)
            .clickable(onClick = onClick)
            .semantics { this.contentDescription = contentDescription },
        contentAlignment = Alignment.Center,
    ) {
        MomentraCatalogueIcon(
            id = "semantic-tool",
            contentDescription = null,
            tint = colors.textPrimary,
            size = 16.dp,
        )
    }
}
