package com.sme1211.germoglio.telefono

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.PowerManager
import android.webkit.JavascriptInterface
import com.sme1211.germoglio.core.AppUpdate
import com.sme1211.germoglio.core.GermoglioJson
import com.sme1211.germoglio.core.Road
import com.sme1211.germoglio.core.Safe
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.addJsonObject
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.put
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.File
import java.io.IOException
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/**
 * Il ponte tra la pagina e Android: nella pagina si chiama "Nativo" (vedi giochi-server/app/casa.js).
 * Le chiamate arrivano su un filo a parte; le risposte lunghe tornano con Germoglio.risposta(id, stato, testo).
 */
class Bridge(
    private val context: Context,
    private val files: Files,
    private val settings: Settings,
    private val steps: Steps,
    private val game: Game,
    private val run: (String) -> Unit,
    private val askSteps: () -> Unit,
    private val install: (File) -> Unit,
    /** Null nella pagina che non si vede: lì non si scambia niente. */
    private val touch: Touch?,
    private val screen: Screen,
    private val wrist: () -> Unit,
) {
    /** Le finestre di Android che la pagina può aprire. */
    interface Screen {
        fun onUi(block: () -> Unit)
        fun share(text: String)
        fun nfcSettings()
        fun keepOn(on: Boolean)
        /** Il bordo dietro alle barre di sistema, chiaro o scuro come la pagina. */
        fun theme(light: Boolean)
        /** Chiede dove salvare o cosa aprire; done riceve null se l'utente ci ripensa. */
        fun saveFile(name: String, done: (Uri?) -> Unit)
        fun savePiece(name: String, done: (Uri?) -> Unit)
        fun write(uri: Uri, bytes: ByteArray)
        fun openFile(done: (Uri?) -> Unit)
        fun write(uri: Uri, text: String)
        fun read(uri: Uri, max: Int): String
        /** Chiede ad Android il permesso di mostrare gli avvisi. */
        fun ask(what: String, done: (Boolean) -> Unit)
        /** Apre la pagina delle impostazioni giusta: qui Android non lascia chiedere con una finestra. */
        fun settings(what: String)
        /** Apre un'altra app: il browser. */
        fun show(intent: Intent)
    }

    private val secrets = Secrets(context)
    private val weather = Weather(context)
    @Volatile
    private var askedNotices = false
    private val work = Executors.newFixedThreadPool(6)
    @Volatile
    private var newApp: AppUpdate? = null

    @JavascriptInterface
    fun leggi(nome: String): String = if (nome in PAGE_FILES || nome == "meteo") files.read(nome) else ""

    @JavascriptInterface
    fun scrivi(nome: String, testo: String): Boolean = nome in PAGE_FILES && files.write(nome, testo)

    @JavascriptInterface
    fun abbinato(): Boolean = settings.token != null

    @JavascriptInterface
    fun esci() { settings.token = null; leaveHome() }

    @JavascriptInterface
    fun indirizzo(): String = settings.home

    @JavascriptInterface
    fun cambiaIndirizzo(testo: String): Boolean = settings.changeHome(testo).also { if (it) leaveHome() }

    /** Come si è raggiunto il server l'ultima volta: "casa", "fuori" o niente. */
    @JavascriptInterface
    fun dove(): String = ROAD.via

    /** La strada da fuori casa vale solo per il server che l'ha data. */
    private fun leaveHome() { secrets.set("fuori", ""); ROAD.forget() }

    @JavascriptInterface
    fun chiedi(id: Int, metodo: String, percorso: String, corpo: String) = background(id) {
        if (!API.matches(percorso) || metodo !in setOf("GET", "POST")) return@background 400 to "{}"
        if (settings.home.isEmpty()) return@background 0 to ""
        val token = settings.token
        val outside = secrets.get("fuori")?.let(Safe::outside)
        val door = outside?.takeIf { ROAD.away(settings.home, it) }
        val request = Request.Builder().url((door?.url ?: settings.home) + percorso).header("x-germoglio-app", "1")
            .method(metodo, if (metodo == "POST") corpo.toRequestBody(JSON) else null)
            .apply { if (token != null) header("Authorization", "Bearer $token") }
            .apply { if (door != null) header("CF-Access-Client-Id", door.id).header("CF-Access-Client-Secret", door.segreto) }
            .build()
        try {
            (if (door != null) STRAIGHT else HTTP).newCall(request).execute().use { res ->
                // Ha risposto qualcun altro, per esempio la porta di Cloudflare: per il giardino è come non aver trovato casa.
                if (outside != null && res.header(SERVER) != outside.casa) { ROAD.forget(); return@use 0 to "" }
                val (fresh, text) = Safe.splitToken(res.body!!.string())
                // Vale solo se nel frattempo non è cambiato profilo.
                if (res.code == 401 && settings.token == token) settings.token = null
                if (res.isSuccessful && fresh != null) settings.token = fresh
                // La pagina sa solo che c'è: indirizzo e chiave restano qui, cifrati.
                if (percorso == "/api/fuori") {
                    if (res.isSuccessful) secrets.set("fuori", if (Safe.outside(text) != null) text else "")
                    return@use res.code to "{}"
                }
                res.code to text
            }
        } catch (_: IOException) {
            ROAD.forget()
            0 to ""
        }
    }

    @JavascriptInterface
    fun passi(): String = buildJsonObject {
        put("sensore", steps.exists)
        put("permesso", steps.allowed)
        put("giorni", GermoglioJson.encodeToJsonElement(steps.pocket().days()))
    }.toString()

    @JavascriptInterface
    fun chiediPassi() = askSteps()

    @JavascriptInterface
    fun versione(): String = buildJsonObject {
        put("nome", BuildConfig.VERSION_NAME)
        put("codice", BuildConfig.VERSION_CODE)
        put("gioco", game.number)
        put("aggiornamenti", BuildConfig.AGGIORNAMENTI.isNotEmpty())
        put("uscita", UpdateJob.seen(context))
        put("posta", BuildConfig.POSTA.isNotEmpty())
    }.toString()

    @JavascriptInterface
    fun cercaAggiornamenti(id: Int) = background(id) {
        newApp = game.look()
        200 to buildJsonObject {
            put("app", newApp?.let { GermoglioJson.encodeToJsonElement(it) } ?: JsonNull)
        }.toString()
    }

    @JavascriptInterface
    fun scaricaApp(id: Int) = background(id) {
        val file = game.downloadApp(newApp ?: game.look() ?: throw IOException("Questa è già l'ultima versione")) { run("Germoglio.scarico($it)") }
        install(file)
        200 to ""
    }

    /** La pagina con i file di tutte le versioni, le novità e le istruzioni, nel browser del telefono. */
    @JavascriptInterface
    fun paginaApp() = screen.onUi { screen.show(Intent(Intent.ACTION_VIEW, Uri.parse(Game.PAGE))) }

    /** Durante una meditazione nessuno tocca lo schermo: non deve spegnersi. */
    @JavascriptInterface
    fun sveglio(si: Boolean) = screen.onUi { screen.keepOn(si) }

    @JavascriptInterface
    fun tema(chiaro: Boolean) = screen.onUi { screen.theme(chiaro) }

    // ---------- scambi ----------

    @JavascriptInterface
    fun nfc(): String = touch?.state() ?: "no"

    @JavascriptInterface
    fun accendiNfc() = screen.onUi { screen.nfcSettings() }

    /** Comincia a cercare l'altro telefono: chi "offre" fa la tessera, chi "riceve" la legge. */
    @JavascriptInterface
    fun tocca(ruolo: String, foglio: String) = screen.onUi { touch?.start(ruolo, foglio) }

    @JavascriptInterface
    fun foglio(testo: String) = screen.onUi { touch?.update(testo) }

    /** Cosa ha sentito l'NFC, per capire perché un tocco non riesce. */
    @JavascriptInterface
    fun diarioNfc(): String = Touch.diary()

    @JavascriptInterface
    fun finetocco() = screen.onUi { touch?.stop() }

    @JavascriptInterface
    fun condividi(testo: String): String { screen.onUi { screen.share(testo) }; return "" }

    @JavascriptInterface
    fun posta(id: Int, corpo: String) = background(id) {
        if (BuildConfig.POSTA.isEmpty()) return@background 0 to ""
        try {
            HTTP.newCall(Request.Builder().url(BuildConfig.POSTA).post(corpo.toRequestBody(JSON)).build()).execute().use { it.code to it.body!!.string() }
        } catch (_: IOException) {
            0 to ""
        }
    }

    // ---------- i Germogli che chiamano ad app chiusa (giochi-server/app/richiami.js) ----------

    /** Una volta sola per ogni apertura, e solo quando serve davvero. */
    private fun askNotices() { if (!askedNotices && !Calls.allowed(context)) { askedNotices = true; screen.onUi { screen.ask("notifiche") {} } } }

    /** Il piano degli avvisi: vuoto finché chi gioca non li accende. */
    @JavascriptInterface
    fun richiami(testo: String): Boolean { if ("\"id\"" in testo) askNotices(); return Calls.set(context, testo) }

    @JavascriptInterface
    fun provaRichiamo(testo: String) { askNotices(); Calls.trial(context, testo) }

    @JavascriptInterface
    fun haRitratto(nome: String): Boolean = Calls.hasPortrait(context, nome)

    @JavascriptInterface
    fun ritratto(nome: String, dati: String): Boolean = Calls.keepPortrait(context, nome, dati)

    // ---------- il tempo fuori ----------

    @JavascriptInterface
    fun luogoScelto(): String = weather.place

    @JavascriptInterface
    fun cercaLuogo(id: Int, nome: String) = background(id) { weather.search(nome) }

    @JavascriptInterface
    fun luogo(testo: String): Boolean = weather.choose(testo)

    /** Quello che manca perché gli avvisi si vedano, detto in italiano. */
    @JavascriptInterface
    fun permessi(): String = buildJsonArray {
        fun missing(what: String, why: String) = addJsonObject { put("k", what); put("testo", why) }
        if (!Calls.allowed(context)) missing("notifiche", "Senza questo permesso gli avvisi dei Germogli non si vedono.")
        if (context.getSystemService(PowerManager::class.java)?.isIgnoringBatteryOptimizations(context.packageName) == false) missing("batteria", "I telefoni Samsung addormentano le app poco usate: togli Germoglio dal risparmio batteria.")
    }.toString()

    @JavascriptInterface
    fun permetti(cosa: String) = screen.onUi { if (cosa == "notifiche") screen.ask(cosa) { if (!it) screen.settings(cosa) else run("window.Germoglio?.permessi?.()") } else screen.settings(cosa) }

    // ---------- l'orologio (giochi-server/app/polso.js) ----------

    @JavascriptInterface
    fun polsoPronto() = wrist()

    @JavascriptInterface
    fun rispondiPolso(id: Int, stato: Int, testo: String) = Wrist.answer(id, stato, testo)

    // ---------- copia di sicurezza ----------

    @JavascriptInterface
    fun salvaCopia(id: Int, nome: String, testo: String) = file(id, { done -> screen.saveFile(nome, done) }) { screen.write(it, testo); "" }

    /** Un pezzo da stampare in 3D: arriva come base64, si salva dove dice la persona. */
    @JavascriptInterface
    fun salvaFile(id: Int, nome: String, dati: String) {
        if (!PIECE.matches(nome) || dati.length > 60_000_000) return answer(id, 0, "Questo file non si può salvare")
        file(id, { done -> screen.savePiece(nome, done) }) { screen.write(it, android.util.Base64.decode(dati, android.util.Base64.DEFAULT)); "" }
    }

    @JavascriptInterface
    fun apriCopia(id: Int) = file(id, screen::openFile) { screen.read(it, MAX_COPY) }

    /** Lo stato 0 senza testo vuol dire: ci ha ripensato. */
    private fun file(id: Int, choose: ((Uri?) -> Unit) -> Unit, use: (Uri) -> String) = screen.onUi {
        choose { uri -> background(id) { if (uri == null) 0 to "" else 200 to use(uri) } }
    }

    private fun background(id: Int, block: () -> Pair<Int, String>) {
        work.execute {
            val start = System.currentTimeMillis()
            val (status, text) = try { block() } catch (e: Exception) {
                android.util.Log.w("Germoglio", "Domanda $id non riuscita dopo ${System.currentTimeMillis() - start} ms: ${e.javaClass.simpleName}")
                0 to (e.message.takeIf { e is IOException } ?: "")
            }
            answer(id, status, text)
        }
    }

    private fun answer(id: Int, status: Int, text: String) = run("Germoglio.risposta($id,$status,${literal(text)})")

    @Synchronized
    fun close() { work.shutdown() }

    companion object {
        private val PAGE_FILES = setOf("giardino", "coda", "visto", "aggiornamento", "scambi", "richiami")
        private const val MAX_COPY = 20_000_000
        private val PIECE = Regex("[a-z0-9-]{1,80}\\.3mf")
        private val API = Regex("""/api/[a-z0-9/-]+""")
        private val JSON = "application/json".toMediaType()
        private val HTTP: OkHttpClient = OkHttpClient.Builder().followRedirects(false)
            .connectTimeout(4, TimeUnit.SECONDS).readTimeout(15, TimeUnit.SECONDS).callTimeout(25, TimeUnit.SECONDS).build()
        private const val SERVER = "x-germoglio"
        /** Verso Cloudflare niente rinvii: una pagina di accesso non è il giardino. */
        private val STRAIGHT: OkHttpClient = HTTP.newBuilder().followRedirects(false).build()
        private val ROAD = Road { home ->
            try {
                STRAIGHT.newBuilder().callTimeout(2500, TimeUnit.MILLISECONDS).build().newCall(Request.Builder().url("$home/api/io").build()).execute().use { it.header(SERVER) }
            } catch (_: IOException) { null }
        }
        /** Un testo scritto come stringa JavaScript, qualunque cosa contenga. */
        fun literal(text: String): String = GermoglioJson.encodeToString(JsonPrimitive(text)).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    }
}
