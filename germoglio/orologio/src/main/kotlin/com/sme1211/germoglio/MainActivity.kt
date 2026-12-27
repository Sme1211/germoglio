package com.sme1211.germoglio

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.sme1211.germoglio.data.Home
import com.sme1211.germoglio.data.Lan
import com.sme1211.germoglio.passi.Steps
import com.sme1211.germoglio.ui.GermoglioTheme
import com.sme1211.germoglio.ui.WatchApp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private var stepsAllowed by mutableStateOf(false)

    private val askSteps = registerForActivityResult(ActivityResultContracts.RequestPermission()) { startSteps() }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Steps.schedule(applicationContext)

        // Solo con l'app visibile: Wi-Fi acceso, passi aggiornati e casa allineata ogni 30 secondi.
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                startSteps()
                // Con il telefono basta il Bluetooth: il Wi-Fi si accende solo per parlare con il server di casa.
                if (Home.state.value.byPhone) keepUp() else Lan.holdWifi(applicationContext) { keepUp() }
            }
        }

        setContent {
            GermoglioTheme {
                val state by Home.state.collectAsStateWithLifecycle()
                WatchApp(
                    state = state,
                    stepsAllowed = stepsAllowed,
                    onPair = { code -> lifecycleScope.launch { Home.pair(code) } },
                    onAskSteps = { askSteps.launch(Steps.PERMISSION) },
                    onTake = { c -> lifecycleScope.launch { Home.move(c, withMe = true) } },
                    onSeed = { lifecycleScope.launch { Home.plant() } },
                    onReturn = { c -> lifecycleScope.launch { Home.move(c, withMe = false) } },
                    onSync = { lifecycleScope.launch { Home.sync(wifi = true) } },
                    onPhone = { lifecycleScope.launch { if (Home.pairPhone()) Steps.schedule(applicationContext) } },
                )
            }
        }
    }

    private suspend fun keepUp() {
        while (true) {
            Steps.flush(applicationContext)
            Home.sync(wifi = true)
            delay(30_000)
        }
    }

    private fun startSteps() {
        stepsAllowed = Steps.allowed(this)
        if (stepsAllowed) lifecycleScope.launch { Steps.register(applicationContext) }
    }
}
