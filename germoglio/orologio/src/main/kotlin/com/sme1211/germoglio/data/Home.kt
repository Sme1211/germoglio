package com.sme1211.germoglio.data

import android.content.Context
import android.content.SharedPreferences
import com.sme1211.germoglio.core.Creature
import com.sme1211.germoglio.core.DaysBody
import com.sme1211.germoglio.core.Drawing
import com.sme1211.germoglio.core.DrawingError
import com.sme1211.germoglio.core.GameLog
import com.sme1211.germoglio.core.GermoglioJson
import com.sme1211.germoglio.core.Ledger
import com.sme1211.germoglio.core.Outing
import com.sme1211.germoglio.core.Paired
import com.sme1211.germoglio.core.ReturnBody
import com.sme1211.germoglio.core.ReturnReply
import com.sme1211.germoglio.core.ServerError
import com.sme1211.germoglio.core.Snapshot
import com.sme1211.germoglio.core.SvgReader
import com.sme1211.germoglio.core.Voice
import com.sme1211.germoglio.ui.Outcome
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import java.io.File
import java.io.IOException
import java.time.LocalDate

data class HomeState(
    val deviceId: String? = null,
    val snapshot: Snapshot = Snapshot(),
    val snapshotDate: String? = null,
    val ledger: Ledger = Ledger(),
    val lastSync: Long = 0,
    val busy: Boolean = false,
    /** Ultimo errore da mostrare, null se tutto va bene. */
    val error: String? = null,
    /** Disegni già letti, per chiave (vedi Creature.artKey). */
    val art: Map<String, Drawing> = emptyMap(),
    /** Appena passato alla fase successiva: si festeggia una volta. */
    val grown: Creature? = null,
    /** Frasi e reazioni del compagno. */
    val outing: Outing? = null,
    /** Partite finite e non ancora arrivate a casa. */
    val games: GameLog = GameLog(),
    /** Vero se il giardino è quello del telefono, via Bluetooth; falso se è quello del server di casa, via Wi-Fi. */
    val byPhone: Boolean = false,
) {
    val paired: Boolean get() = deviceId != null
    val companion: Creature? get() = snapshot.creatures.find { it.place.id == deviceId }
}

/**
 * Collegamento con la casa dei Germogli. Tutto resta anche sul polso: senza rete si continua a
 * camminare e a curare, e al ritorno il registro si allinea da solo.
 */
object Home {
    /** Le facce delle reazioni ai tocchi. */
    const val LOVED = "innamorato"
    const val HAPPY = "felice"
    const val POUT = "imbronciato"
    private val REACTIONS = setOf(LOVED, HAPPY, POUT)

    private lateinit var app: Context
    private val prefs: SharedPreferences by lazy { app.getSharedPreferences("casa", Context.MODE_PRIVATE) }
    private val net = Mutex()
    private val _state = MutableStateFlow(HomeState())
    val state: StateFlow<HomeState> = _state

    fun init(context: Context) {
        if (::app.isInitialized) return
        app = context.applicationContext
        val snapshot = decode<Snapshot>("casa") ?: Snapshot()
        _state.value = HomeState(
            deviceId = prefs.getString("dispositivo", null),
            snapshot = snapshot,
            snapshotDate = prefs.getString("casa-giorno", null),
            ledger = decode<Ledger>("registro") ?: Ledger(),
            lastSync = prefs.getLong("ultimo", 0),
            outing = decode<Outing>("fuori"),
            games = decode<GameLog>("partite") ?: GameLog(),
            byPhone = prefs.getBoolean("telefono", false),
            art = File(app.filesDir, "disegni").listFiles().orEmpty().mapNotNull { f -> readArt(f)?.let { f.nameWithoutExtension to it } }.toMap(),
        )
    }

    fun today(): String = LocalDate.now().toString()
    private inline fun <reified T> decode(key: String): T? = prefs.getString(key, null)?.let {
        try { GermoglioJson.decodeFromString<T>(it) } catch (e: SerializationException) { null }
    }

    /** Ogni modifica al registro passa di qui, anche dal servizio dei passi: un solo scrittore alla volta. */
    @Synchronized
    fun editLedger(change: (Ledger) -> Ledger) {
        val next = change(_state.value.ledger)
        _state.update { it.copy(ledger = next) }
        prefs.edit().putString("registro", GermoglioJson.encodeToString(Ledger.serializer(), next)).apply()
    }

    fun careLeft(water: Boolean): Int = _state.value.run { ledger.careLeft(today(), water, companion?.today, snapshotDate) }

    /** Cura fatta sul polso. Vero se conta per la crescita, falso se per oggi è già sazio. */
    fun care(water: Boolean): Boolean {
        val counted = careLeft(water) > 0
        if (counted) editLedger { it.care(today(), water) }
        return counted
    }

    @Synchronized
    private fun editGames(change: (GameLog) -> GameLog) {
        val next = change(_state.value.games)
        _state.update { it.copy(games = next) }
        prefs.edit().putString("partite", GermoglioJson.encodeToString(GameLog.serializer(), next)).apply()
    }

    /** Partite che oggi fanno ancora crescere il Germoglio. */
    fun gamesLeft(c: Creature): Int = _state.value.run {
        games.left(c.id, snapshot.creatures.find { it.id == c.id }?.today?.games?.takeIf { snapshotDate == today() }, today())
    }
    fun best(game: String): Int = _state.value.run { games.best(game, snapshot.records) }

    /** Partita finita: resta sul polso finché la casa non la riceve. */
    fun played(c: Creature, game: String, points: Int): Outcome {
        val outcome = Outcome(counted = gamesLeft(c) > 0, record = points > best(game), says = Voice.game(_state.value.outing?.takeIf { it.id == c.id }))
        editGames { it.add(c.id, game, points, System.currentTimeMillis()) }
        return outcome
    }

    private suspend fun sendGames(wifi: Boolean) {
        while (true) {
            val batch = _state.value.games.waiting.take(GameLog.BATCH).ifEmpty { return }
            val reply = try {
                post("/api/ritorno", GermoglioJson.encodeToString(ReturnBody.serializer(), ReturnBody(batch)), wifi)
            } catch (e: HttpError) {
                // Un server non ancora aggiornato non conosce questi giochi: passi e cure vanno avanti lo stesso.
                if (e.code == 401) throw e else return
            }
            val got = GermoglioJson.decodeFromString<ReturnReply>(reply).ricevute
            editGames { it.received(got) }
            if (got < batch.last().n) return
        }
    }

    fun celebrated() = _state.update { it.copy(grown = null) }

    /** Nessun codice: orologio e telefono sono già abbinati tra loro, e Google consegna solo tra app con la stessa firma. */
    suspend fun pairPhone(): Boolean = hand(byPhone = true) {
        val paired = GermoglioJson.decodeFromString<Paired>(Phone.ask(app, "POST", "/api/abbina", "{}"))
        prefs.edit().putString("token", paired.token).putString("dispositivo", paired.id).putBoolean("telefono", true).apply()
        _state.update { it.copy(deviceId = paired.id, byPhone = true) }
        // Un giardino nuovo non sa niente dei giorni già raccontati all'altro.
        editLedger { it.copy(sent = emptyMap()) }
        tell(wifi = true)
        look(wifi = true)
    }

    /** L'allineamento di ogni mezzo minuto: non si vede e non blocca i tasti. */
    suspend fun sync(wifi: Boolean): Boolean = _state.value.paired && quietly(wifi) { tell(wifi); look(wifi); paint(wifi) }

    /** L'allineamento chiesto con un tasto. */
    suspend fun syncNow(): Boolean = _state.value.paired && hand { tell(wifi = true); look(wifi = true) }

    /** Prima si mandano i passi fatti finora, così restano a chi li ha camminati. */
    suspend fun move(creature: Creature, withMe: Boolean): Boolean = hand {
        tell(wifi = true)
        post("/api/germogli/${creature.id}/luogo", buildJsonObject { put("dove", if (withMe) "con-me" else Creature.GARDEN) }.toString(), wifi = true)
        look(wifi = true)
    }

    /** Un seme nuovo che nasce già sul polso. Il nome si cambia quando si vuole dal giardino. */
    suspend fun plant(): Boolean = hand {
        tell(wifi = true)
        val used = _state.value.snapshot.creatures.map { it.name }.toSet()
        val name = SEED_NAMES.filter { it !in used }.ifEmpty { SEED_NAMES }.random()
        val reply = post("/api/semi", buildJsonObject { put("nome", name) }.toString(), wifi = true)
        val id = GermoglioJson.parseToJsonElement(reply).jsonObject.getValue("creature").jsonObject.getValue("id").jsonPrimitive.content
        post("/api/germogli/$id/luogo", """{"dove":"con-me"}""", wifi = true)
        look(wifi = true)
    }

    private val SEED_NAMES = listOf("Timo", "Menta", "Ginestra", "Malva", "Alloro", "Ortica", "Mirto", "Salvia", "Trifoglio", "Verbena", "Zenzero", "Pimpinella")

    /** Racconta passi, cure e partite. Sono totali e numeri d'ordine: fermarsi a metà e rifarlo non raddoppia niente. */
    private suspend fun tell(wifi: Boolean) {
        val unsent = _state.value.ledger.unsent()
        if (unsent.isNotEmpty()) {
            post("/api/passi", GermoglioJson.encodeToString(DaysBody.serializer(), DaysBody(unsent)), wifi)
            editLedger { it.markSent(unsent) }
        }
        sendGames(wifi)
    }

    /** Chiede com'è il giardino e lo mostra subito, con i disegni che ci sono già. */
    private suspend fun look(wifi: Boolean) {
        val text = get("/api/stato", wifi)
        val snapshot = GermoglioJson.decodeFromString<Snapshot>(text)
        snapshot.io?.takeIf { it != _state.value.deviceId }?.let { id -> prefs.edit().putString("dispositivo", id).apply(); _state.update { it.copy(deviceId = id) } }
        val before = _state.value.companion
        val mine = snapshot.creatures.find { it.place.id == _state.value.deviceId }
        val outing = mine?.let { GermoglioJson.decodeFromString<Outing>(get("/api/germogli/${it.id}/fuori", wifi)) }
        val now = System.currentTimeMillis()
        prefs.edit().putString("casa", text).putString("casa-giorno", today()).putLong("ultimo", now)
            .putString("fuori", outing?.let { GermoglioJson.encodeToString(Outing.serializer(), it) }).apply()
        _state.update { s ->
            val next = s.copy(snapshot = snapshot, snapshotDate = today(), lastSync = now, outing = outing)
            val c = next.companion
            if (c != null && before != null && c.id == before.id && c.stage > before.stage) next.copy(grown = c) else next
        }
    }

    /** I disegni che mancano, uno alla volta: ognuno appare appena arriva. Prima le facce di adesso, poi le altre. */
    private suspend fun paint(wifi: Boolean) {
        val (snapshot, mine, outing) = _state.value.run { Triple(snapshot, companion, outing) }
        val wanted = buildList {
            for (c in snapshot.creatures) for (asleep in listOf(false, true)) add(Triple(c, c.mood, asleep))
            // Per il compagno si tengono anche le facce che potrà fare in giro, quando la rete non c'è.
            if (mine != null) for (mood in setOf(Creature.CALM) + REACTIONS + outing?.walk.orEmpty().map { it.mood }) add(Triple(mine, mood, false))
        }
        val keys = wanted.map { (c, mood, asleep) -> c.artKey(mood, asleep) }.toSet()
        for ((c, mood, asleep) in wanted) {
            val key = c.artKey(mood, asleep)
            if (key !in _state.value.art) loadArt(c, mood, asleep, key, wifi)?.let { d -> _state.update { it.copy(art = it.art + (key to d)) } }
        }
        // I disegni vecchi si tolgono alla fine: finché non ci sono i nuovi, meglio quelli.
        _state.update { it.copy(art = it.art.filterKeys { k -> k in keys }) }
        File(app.filesDir, "disegni").listFiles()?.filter { it.nameWithoutExtension !in keys }?.forEach { it.delete() }
    }

    private suspend fun loadArt(c: Creature, mood: String, asleep: Boolean, key: String, wifi: Boolean): Drawing? = try {
        val svg = get("/api/germogli/${c.id}/disegno?umore=$mood&addosso=${c.wear.orEmpty()}&sonno=${if (asleep) 1 else 0}", wifi)
        val drawing = SvgReader.read(svg)
        artFile(key).apply { parentFile?.mkdirs() }.writeText(svg)
        drawing
    } catch (e: DrawingError) {
        null
    }

    private fun artFile(key: String) = File(app.filesDir, "disegni/$key.svg")
    private fun readArt(file: File): Drawing? =
        try { SvgReader.read(file.readText()) } catch (e: DrawingError) { null } catch (e: IOException) { null }

    private fun url(path: String) = prefs.getString("server", "") + path
    private suspend fun get(path: String, wifi: Boolean) = if (_state.value.byPhone) Phone.ask(app, "GET", path) else Lan.get(app, url(path), prefs.getString("token", null), wifi)
    private suspend fun post(path: String, body: String, wifi: Boolean) =
        if (_state.value.byPhone) Phone.ask(app, "POST", path, body) else Lan.post(app, url(path), prefs.getString("token", null), body, wifi)

    private fun told(e: HttpError) = try { GermoglioJson.decodeFromString<ServerError>(e.body).errore.ifEmpty { null } } catch (_: SerializationException) { null } ?: "Errore ${e.code}"

    /** L'allineamento silenzioso in corso, se c'è. */
    @Volatile private var background: Job? = null

    /** Chi tocca un tasto non aspetta l'allineamento silenzioso: lo ferma, fa la sua cosa, e i disegni arrivano dopo. */
    private suspend fun hand(byPhone: Boolean = _state.value.byPhone, block: suspend () -> Unit): Boolean {
        _state.update { it.copy(busy = true) }
        background?.cancel()
        val done = try { act(wifi = true, byPhone, block) } finally { _state.update { it.copy(busy = false) } }
        if (done) quietly(wifi = true) { paint(wifi = true) }
        return done
    }

    private suspend fun quietly(wifi: Boolean, block: suspend () -> Unit): Boolean = coroutineScope {
        var done = false
        // Un lavoro a parte: fermarlo non ferma chi lo ha chiesto.
        val job = launch { done = act(wifi, _state.value.byPhone, block) }
        background = job
        job.join()
        done
    }

    private suspend fun act(wifi: Boolean, byPhone: Boolean, block: suspend () -> Unit): Boolean = net.withLock {
        withContext(Dispatchers.IO) {
            val problem: String? = try {
                block()
                null
            } catch (e: HttpError) {
                // Dispositivo tolto dal server: si riparte dall'abbinamento, il registro resta.
                if (e.code == 401) {
                    prefs.edit().remove("token").remove("dispositivo").apply()
                    _state.update { it.copy(deviceId = null) }
                }
                told(e)
            } catch (e: IOException) {
                if (byPhone) "Telefono lontano" else "Casa non raggiungibile"
            } catch (e: SerializationException) {
                "Risposta non valida"
            }
            // In background un errore di rete è normale (sei fuori): non si mostra.
            if (wifi || problem == null) _state.update { it.copy(error = problem) }
            problem == null
        }
    }
}
