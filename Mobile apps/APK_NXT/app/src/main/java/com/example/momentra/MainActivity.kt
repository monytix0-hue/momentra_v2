package com.example.momentra

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.Modifier
import com.example.momentra.ui.shell.MomentraRoot
import com.example.momentra.ui.theme.MomentraNextTheme
import com.example.momentra.ui.theme.PersonalCanvasPreview

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        PersonalCanvasPreview.applyDebugId(intent?.getStringExtra(EXTRA_CANVAS))
        com.example.momentra.ui.personal.PersonalPulseFixturePreview.applyDebugId(intent?.getStringExtra(EXTRA_PULSE))
        enableEdgeToEdge()
        setContent {
            MomentraNextTheme {
                MomentraRoot(modifier = Modifier.fillMaxSize())
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        PersonalCanvasPreview.applyDebugId(intent.getStringExtra(EXTRA_CANVAS))
        com.example.momentra.ui.personal.PersonalPulseFixturePreview.applyDebugId(intent.getStringExtra(EXTRA_PULSE))
    }

    companion object {
        const val EXTRA_CANVAS = "nxt_canvas"
        const val EXTRA_PULSE = "nxt_pulse"
    }
}
