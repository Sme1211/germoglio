package com.sme1211.germoglio.telefono

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebView
import com.google.android.gms.tasks.Task
import com.google.android.gms.tasks.TaskCompletionSource
import com.google.android.gms.wearable.WearableListenerService
import com.sme1211.germoglio.core.WristAsk
import com.sme1211.germoglio.core.WristMail
import com.sme1211.germoglio.core.WristReply

/**
 * L'orologio chiede, la pagina risponde (giochi-server/app/polso.js). Se il giardino è aperto risponde lui; se l'app è
 * chiusa si apre una pagina che non si vede, e si chiude da sola quando l'orologio non chiede più niente.
 * Una pagina alla volta: due insieme scriverebbero sullo stesso giardino.
 */
object Wrist {
    private const val PATIENCE = 50_000L // dopo un minuto il Bluetooth lascia perdere: meglio dirlo prima
    private const val REST = 60_000L
    private val main = Handler(Looper.getMainLooper())

    // Da qui in giù si tocca tutto solo dal filo principale.
    private class Waiting(val script: String, val done: (WristReply) -> Unit) { var sent = false }
    private val waiting = LinkedHashMap<Int, Waiting>()
    private var last = 0
    private var owner: Any? = null
    private var run: ((String) -> Unit)? = null
    private var ready = false
    private var hidden: Hidden? = null

    /** [patience]: chi chiede da una notifica ha meno tempo dell'orologio. */
    fun ask(context: Context, ask: WristAsk, patience: Long = PATIENCE, done: (WristReply) -> Unit) {
        val app = context.applicationContext
        main.post {
            val id = ++last
            waiting[id] = Waiting("Germoglio.polso($id,${Bridge.literal(ask.m)},${Bridge.literal(ask.p)},${Bridge.literal(ask.b)})", done)
            main.postDelayed({ answer(id, 504, """{"errore":"Il telefono ci mette troppo: riprova"}""") }, patience)
            main.removeCallbacks(sleep)
            if (owner == null) open(app)
            flush()
        }
    }

    fun answer(id: Int, status: Int, text: String) {
        main.post {
            waiting.remove(id)?.done?.invoke(WristReply(status, text))
            if (waiting.isEmpty() && hidden != null) { main.removeCallbacks(sleep); main.postDelayed(sleep, REST) }
        }
    }

    /** Si apre il giardino vero: la pagina nascosta si toglie di mezzo, e le domande non ancora fatte passano a lui. */
    fun visible(page: Any, tell: (String) -> Unit) {
        close()
        owner = page; run = tell; ready = false
    }

    fun gone(page: Any) { if (owner === page) { reloading(page); owner = null; run = null } }

    /** La pagina è pronta a rispondere. */
    fun ready(page: Any) { main.post { if (owner === page) { ready = true; flush() } } }

    /** La pagina se ne va o si ricarica. Le domande già fatte non si ripetono da sole: un seme si pianterebbe due volte. */
    fun reloading(page: Any) {
        if (owner !== page) return
        ready = false
        for (id in waiting.filterValues { it.sent }.keys.toList()) waiting.remove(id)?.done?.invoke(WristReply(503, """{"errore":"Il telefono stava aprendo il giardino: riprova"}"""))
    }

    private fun flush() {
        val tell = run ?: return
        if (!ready) return
        for (w in waiting.values.toList()) if (!w.sent) { w.sent = true; tell(w.script) }
    }

    private val sleep = Runnable { if (waiting.isEmpty()) close() }
    private fun close() { hidden?.let { hidden = null; gone(it); it.destroy() } }
    private fun open(app: Context) {
        val page = Hidden(app)
        hidden = page; owner = page; run = page::tell; ready = false
        page.load()
    }

    /** La pagina in tasca: tasca.html, dentro una finestra che nessuno vede. */
    private class Hidden(app: Context) {
        private val game = Game(app)
        private val web = WebView(app)
        private val bridge = Bridge(
            app, Files(app), Settings(app), Steps(app), game, run = ::tell, askSteps = {}, install = {},
            touch = null, screen = Nowhere, wrist = { ready(this) },
        )
        init {
            GamePage.prepare(web, bridge, object : GamePage.Client(game) {
                override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean { main.post { close() }; return true }
            })
        }
        private var alive = true
        fun load() = web.loadUrl(GamePage.HOME + "tasca.html")
        fun tell(script: String) { main.post { if (alive) web.evaluateJavascript(script, null) } }
        fun destroy() { alive = false; bridge.close(); web.destroy() }
    }

    /** Senza schermo non si aprono finestre: vale solo quello che è già permesso. */
    private object Nowhere : Bridge.Screen {
        override fun onUi(block: () -> Unit) { main.post(block) }
        override fun share(text: String) = Unit
        override fun nfcSettings() = Unit
        override fun keepOn(on: Boolean) = Unit
        override fun theme(light: Boolean) = Unit
        override fun saveFile(name: String, done: (Uri?) -> Unit) = done(null)
        override fun savePiece(name: String, done: (Uri?) -> Unit) = done(null)
        override fun write(uri: Uri, bytes: ByteArray) = Unit
        override fun openFile(done: (Uri?) -> Unit) = done(null)
        override fun write(uri: Uri, text: String) = Unit
        override fun read(uri: Uri, max: Int) = ""
        override fun ask(what: String, done: (Boolean) -> Unit) = done(false)
        override fun settings(what: String) = Unit
        override fun show(intent: Intent) = Unit
    }
}

/** Le domande arrivano dai servizi di Google, che le consegnano solo tra app con lo stesso nome e la stessa firma. */
class WristService : WearableListenerService() {
    override fun onRequest(nodeId: String, path: String, request: ByteArray): Task<ByteArray>? {
        if (path != WristMail.PATH) return null
        val ask = WristMail.ask(request) ?: return null
        val out = TaskCompletionSource<ByteArray>()
        Wrist.ask(applicationContext, ask) { out.setResult(WristMail.pack(it)) }
        return out.task
    }
}

/** Solo nell'APK di prova (vedi @bool/prova): fa la parte dell'orologio, che nell'emulatore non c'è. */
class TrialReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (!BuildConfig.PROVA) return
        // Un tasto di una notifica, come lo manderebbe Android: "a" l'azione, "d" di quale avviso.
        intent.getStringExtra("a")?.let { action ->
            val tap = Intent(action).setClass(context, CallReceiver::class.java).setData(Uri.fromParts("germoglio", intent.getStringExtra("d") ?: "", null))
            return context.sendBroadcast(tap)
        }
        val ask = WristMail.ask(WristMail.pack(WristAsk(intent.getStringExtra("m") ?: "GET", intent.getStringExtra("p") ?: "", intent.getStringExtra("b")?.let { Uri.decode(it) } ?: "")) ?: return) ?: return
        val result = goAsync()
        Wrist.ask(context, ask) { result.resultCode = it.s; result.resultData = Uri.encode(it.t); result.finish() }
    }
}
