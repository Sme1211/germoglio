package com.sme1211.germoglio.telefono

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebView
import androidx.core.content.ContextCompat
import android.content.pm.PackageManager
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.updatePadding
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException

/** Uno schermo solo: il giardino. Le pagine arrivano dal telefono stesso, mai da Internet. */
class MainActivity : ComponentActivity() {
    private lateinit var web: WebView
    private lateinit var frame: FrameLayout
    private lateinit var game: Game
    private lateinit var steps: Steps
    private lateinit var bridge: Bridge
    private lateinit var touch: Touch
    private val main = Handler(Looper.getMainLooper())

    private val stepsPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { followSteps(); tell("Germoglio.passi()") }

    private var allowed: (Boolean) -> Unit = {}
    private val permissions = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { got -> allowed(got.isNotEmpty() && got.values.all { it }) }

    private var chosen: (Uri?) -> Unit = {}
    private val newPiece = registerForActivityResult(ActivityResultContracts.CreateDocument("application/octet-stream")) { chosen(it) }
    private val newFile = registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { chosen(it) }
    private val oldFile = registerForActivityResult(ActivityResultContracts.OpenDocument()) { chosen(it) }

    private val screen = object : Bridge.Screen {
        override fun onUi(block: () -> Unit) = runOnUiThread { if (!isDestroyed) block() }
        override fun share(text: String) = open(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null))
        override fun keepOn(on: Boolean) = if (on) window.addFlags(FLAG_KEEP_SCREEN_ON) else window.clearFlags(FLAG_KEEP_SCREEN_ON)
        override fun theme(light: Boolean) {
            frame.setBackgroundColor(getColor(if (light) R.color.carta else R.color.ic_background))
            WindowCompat.getInsetsController(window, frame).run { isAppearanceLightStatusBars = light; isAppearanceLightNavigationBars = light }
        }
        override fun nfcSettings() = open(Intent(Settings.ACTION_NFC_SETTINGS))
        override fun saveFile(name: String, done: (Uri?) -> Unit) = choose(done) { newFile.launch(name) }
        override fun savePiece(name: String, done: (Uri?) -> Unit) = choose(done) { newPiece.launch(name) }
        override fun write(uri: Uri, bytes: ByteArray) = (contentResolver.openOutputStream(uri, "wt") ?: throw IOException("Non riesco a scrivere qui")).use { it.write(bytes) }
        // I gestori di file danno alle copie tipi diversi: si guarda il contenuto, non il tipo.
        override fun openFile(done: (Uri?) -> Unit) = choose(done) { oldFile.launch(arrayOf("*/*")) }
        override fun write(uri: Uri, text: String) = write(uri, text.encodeToByteArray())
        override fun read(uri: Uri, max: Int): String {
            val out = ByteArrayOutputStream()
            (contentResolver.openInputStream(uri) ?: throw IOException("Non riesco a leggere questo file")).use { from ->
                val buffer = ByteArray(65_536)
                while (true) {
                    val n = from.read(buffer)
                    if (n < 0) break
                    out.write(buffer, 0, n)
                    if (out.size() > max) throw IOException("Questo file non è una copia di Germoglio")
                }
            }
            return out.toByteArray().decodeToString()
        }
        override fun ask(what: String, done: (Boolean) -> Unit) {
            val names = when (what) {
                "notifiche" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) arrayOf(Manifest.permission.POST_NOTIFICATIONS) else return done(Calls.allowed(this@MainActivity))
                else -> return done(false)
            }
            if (names.all { ContextCompat.checkSelfPermission(this@MainActivity, it) == PackageManager.PERMISSION_GRANTED }) return done(true)
            allowed = done
            permissions.launch(names)
        }
        override fun settings(what: String) {
            val mine = Uri.fromParts("package", packageName, null)
            open(when {
                what == "batteria" -> Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
                what == "notifiche" -> Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
                else -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, mine)
            }, Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, mine))
        }
        override fun show(intent: Intent) = open(intent)
        private fun choose(done: (Uri?) -> Unit, launch: () -> Unit) {
            chosen = done
            try { launch() } catch (_: ActivityNotFoundException) { done(null) }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT))
        super.onCreate(savedInstanceState)
        steps = Steps(this)
        game = Game(this)
        touch = Touch(this, ::tell)
        bridge = Bridge(
            applicationContext, Files(this), com.sme1211.germoglio.telefono.Settings(this), steps, game,
            run = ::tell,
            askSteps = { runOnUiThread { if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) stepsPermission.launch(Manifest.permission.ACTIVITY_RECOGNITION) } },
            install = { runOnUiThread { install(it) } },
            touch = touch,
            screen = screen,
            wrist = { Wrist.ready(this) },
        )
        Weather.page = { tell("window.Germoglio?.meteo?.()") }
        Weather.follow(this)
        UpdateJob.plan(this)
        Wrist.visible(this, ::tell)
        frame = FrameLayout(this)
        // Il gioco resta dentro lo spazio libero: né sotto l'ora, né sotto la tastiera.
        ViewCompat.setOnApplyWindowInsetsListener(frame) { v, insets ->
            val i = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            v.updatePadding(i.left, i.top, i.right, i.bottom)
            WindowInsetsCompat.CONSUMED
        }
        setContentView(frame)
        openPage()
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() = web.evaluateJavascript("window.Germoglio?.indietro()") { if (it != "true") moveTaskToBack(true) }
        })
    }

    private fun openPage() {
        web = WebView(this).apply { overScrollMode = WebView.OVER_SCROLL_NEVER }
        GamePage.prepare(web, bridge, client)
        frame.addView(web, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        web.loadUrl(GamePage.HOME)
    }

    private val client by lazy { object : GamePage.Client(game) {
        /** Android può chiudere la pagina se manca memoria: si riapre, il giardino è già salvato. */
        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            touch.stop()
            frame.removeView(view)
            view.destroy()
            Wrist.reloading(this@MainActivity)
            openPage()
            return true
        }
    } }

    private fun tell(script: String) { main.post { if (!isDestroyed) web.evaluateJavascript(script, null) } }

    private fun followSteps() = steps.follow { tell("Germoglio.passi()") }

    private fun install(apk: File) {
        val uri = FileProvider.getUriForFile(this, "$packageName.file", apk)
        val intent = Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        open(intent)
    }

    /** Se nessuna app sa aprirlo, la pagina resta dov'è. */
    private fun open(intent: Intent, instead: Intent? = null) { try { startActivity(intent) } catch (_: ActivityNotFoundException) { instead?.let { open(it) } } }

    override fun onResume() {
        super.onResume()
        web.onResume()
        followSteps()
        touch.resume()
        Calls.watching = true
        Calls.seen(this)
        UpdateJob.clear(this)
    }

    override fun onPause() {
        Calls.watching = false
        touch.pause()
        steps.rest()
        web.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        main.removeCallbacksAndMessages(null)
        Weather.page = null
        Wrist.gone(this)
        touch.stop()
        bridge.close()
        frame.removeAllViews()
        web.destroy()
        super.onDestroy()
    }
}
