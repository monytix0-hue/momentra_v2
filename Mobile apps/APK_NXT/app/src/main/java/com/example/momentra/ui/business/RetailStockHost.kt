package com.example.momentra.ui.business

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian

private val RetailAccent = Color(0xFF76D9FA)

/**
 * Unified Retail stock entry (V2.3 / V6.0) — Receive / Adjust / Move / Request.
 * Posts through shared inventory commands; no client-side stock arithmetic.
 */
@Composable
fun RetailStockHost(
    onBack: () -> Unit,
    onAction: (BizQuickAddAction) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier
            .fillMaxSize()
            .background(UnifiedObsidian.Canvas)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text("STOCK", color = RetailAccent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
        Text("One place for physical movements.", color = UnifiedObsidian.TextPrimary, fontSize = 22.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
        Text(
            "Balances come from the server inventory ledger. Request transitions that are unsupported stay unavailable.",
            color = UnifiedObsidian.TextSecondary,
            fontSize = 13.sp,
            fontFamily = PlusJakartaSans,
        )
        Spacer(Modifier.height(4.dp))
        StockTile("Receive", "Incoming accepted quantity · ReceiveGoods") {
            onAction(BizQuickAddAction.RECEIVE_GOODS)
        }
        StockTile("Adjust", "Count or correct · AdjustStock") {
            onAction(BizQuickAddAction.ADJUST_STOCK)
        }
        StockTile("Move", "Transfer between locations · RequestStockTransfer") {
            onAction(BizQuickAddAction.TRANSFER_STOCK)
        }
        StockTile("Issue / dispatch", "Tracked outbound where eligible · DispatchGoods") {
            onAction(BizQuickAddAction.ISSUE_STOCK)
        }
        Text(
            "Request lifecycle follow-ons use the same typed forms. Unsupported transitions are rejected by the API.",
            color = UnifiedObsidian.TextSecondary,
            fontSize = 12.sp,
            fontFamily = PlusJakartaSans,
        )
        MomentraSecondaryButton(label = "Close", onClick = onBack)
    }
}

@Composable
private fun StockTile(title: String, subtitle: String, onClick: () -> Unit) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(UnifiedObsidian.Raised)
            .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(16.dp))
            .clickable(onClick = onClick)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Text(title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold, fontFamily = PlusJakartaSans, fontSize = 16.sp)
        Text(subtitle, color = UnifiedObsidian.TextSecondary, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    }
}
