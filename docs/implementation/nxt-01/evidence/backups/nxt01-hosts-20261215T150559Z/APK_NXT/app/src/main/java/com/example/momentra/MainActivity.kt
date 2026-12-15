package com.example.momentra

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.Modifier
import com.example.momentra.ui.shell.MomentraRoot
import com.example.momentra.ui.theme.MomentraNextTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            MomentraNextTheme {
                MomentraRoot(modifier = Modifier.fillMaxSize())
            }
        }
    }
}
