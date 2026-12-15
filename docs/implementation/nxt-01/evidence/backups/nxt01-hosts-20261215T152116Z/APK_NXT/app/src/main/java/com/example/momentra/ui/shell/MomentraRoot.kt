package com.example.momentra.ui.shell

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.momentra.ui.auth.AuthPhase
import com.example.momentra.ui.auth.AuthViewModel
import com.example.momentra.ui.auth.SignInScreen
import com.example.momentra.ui.theme.MomentraTokens

@Composable
fun MomentraRoot(
    modifier: Modifier = Modifier,
    authViewModel: AuthViewModel = viewModel(),
) {
    val authState by authViewModel.state.collectAsStateWithLifecycle()

    when (authState.phase) {
        AuthPhase.CheckingSession,
        AuthPhase.Authenticating,
        AuthPhase.AuthenticatedBootstrapping,
        -> {
            Box(
                modifier = modifier
                    .fillMaxSize()
                    .background(MomentraTokens.Canvas),
                contentAlignment = Alignment.Center,
            ) {
                CircularProgressIndicator(color = MomentraTokens.GlobalPrimary)
            }
        }

        AuthPhase.SignedOut -> {
            SignInScreen(
                state = authState,
                onEmailChange = authViewModel::onEmailChange,
                onPasswordChange = authViewModel::onPasswordChange,
                onEmailSignIn = authViewModel::signInEmail,
                onGoogleSignIn = authViewModel::signInGoogle,
                modifier = modifier,
            )
        }

        AuthPhase.BootstrapFailed -> {
            BootstrapFailedPanel(
                message = authState.error ?: "Bootstrap unavailable",
                onRetry = authViewModel::retryBootstrap,
                onSignOut = authViewModel::signOut,
                modifier = modifier,
            )
        }

        AuthPhase.Authenticated -> {
            RootShell(
                identity = authState.identity,
                onSignOut = authViewModel::signOut,
                modifier = modifier,
            )
        }
    }
}
