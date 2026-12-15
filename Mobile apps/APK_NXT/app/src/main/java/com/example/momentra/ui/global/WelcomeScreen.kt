package com.example.momentra.ui.global

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.BuildConfig
import com.example.momentra.R
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.designsystem.MomentraTertiaryButton
import com.example.momentra.ui.designsystem.Nr02CatalogueGate
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans

@Composable
fun WelcomeScreen(
    onDiscover: () -> Unit,
    onCreateAccount: () -> Unit,
    onSignIn: () -> Unit,
    modifier: Modifier = Modifier,
    onOpenCatalogue: (() -> Unit)? = null,
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(MomentraTokens.CanvasColor)
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Image(
            painter = painterResource(R.drawable.momentra_logo),
            contentDescription = "Momentra",
            modifier = Modifier
                .fillMaxWidth()
                .widthIn(max = 280.dp)
                .height(120.dp)
                .semantics { contentDescription = "Momentra logo" },
            contentScale = ContentScale.Fit,
        )
        Text(
            "TOGETHER · FORWARD",
            color = MomentraTokens.Muted,
            fontFamily = PlusJakartaSans,
            fontSize = 11.sp,
            letterSpacing = 2.sp,
        )
        Spacer(Modifier.height(28.dp))
        Text(
            "Welcome",
            color = MomentraTokens.Text,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 28.sp,
        )
        Spacer(Modifier.height(8.dp))
        Text(
            "Explore the product tour, sign in, or create an account. No private data is shown before signup.",
            color = MomentraTokens.Muted,
            fontFamily = PlusJakartaSans,
            fontSize = 14.sp,
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(28.dp))
        MomentraPrimaryButton(label = "Discover Momentra", onClick = onDiscover)
        Spacer(Modifier.height(10.dp))
        MomentraSecondaryButton(label = "Create account", onClick = onCreateAccount)
        Spacer(Modifier.height(10.dp))
        MomentraTertiaryButton(label = "Sign in", onClick = onSignIn)
        if (BuildConfig.DEBUG && Nr02CatalogueGate.isCatalogueAvailable && onOpenCatalogue != null) {
            Spacer(Modifier.height(16.dp))
            MomentraTertiaryButton(label = "NR02 catalogue (DEBUG)", onClick = onOpenCatalogue)
        }
        Spacer(Modifier.height(24.dp))
    }
}

@Composable
fun SplashBrandScreen(modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(MomentraTokens.CanvasColor),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Image(
            painter = painterResource(R.drawable.momentra_logo),
            contentDescription = "Momentra",
            modifier = Modifier
                .fillMaxWidth()
                .widthIn(max = 240.dp)
                .height(100.dp),
            contentScale = ContentScale.Fit,
        )
        Spacer(Modifier.height(12.dp))
        Text(
            "TOGETHER · FORWARD",
            color = MomentraTokens.Muted,
            fontFamily = PlusJakartaSans,
            fontSize = 11.sp,
            letterSpacing = 2.sp,
        )
    }
}
