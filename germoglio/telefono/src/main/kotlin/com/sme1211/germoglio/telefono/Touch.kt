package com.sme1211.germoglio.telefono

import android.app.Activity
import android.content.ComponentName
import android.content.pm.PackageManager
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.nfc.cardemulation.CardEmulation
import android.nfc.cardemulation.HostApduService
import android.nfc.tech.IsoDep
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import com.sme1211.germoglio.core.Tap
import com.sme1211.germoglio.core.TapCard
import com.sme1211.germoglio.core.TapReader
import java.io.IOException
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.random.Random

/**
 * Gli scambi con un tocco. Android non passa più file tra due telefoni da solo, quindi uno finge di essere una tessera
 * ([CardService]) e l'altro la legge. Il passaggio dei fogli è in core/Tap.kt ed è uguale nei due versi, le regole nella pagina.
 *
 * All'inizio chi offre fa la tessera e chi riceve legge. Non tutti i telefoni però sanno farlo in quel verso: su alcuni il
 * comando non arriva all'app che fa la tessera. Se dopo un po' non si sono trovati, da Android 15 ognuno cambia parte ogni
 * paio di secondi, con tempi a caso: prima o poi capita il verso che funziona.
 */
class Touch(private val activity: Activity, private val run: (String) -> Unit) {
    private val adapter: NfcAdapter? = NfcAdapter.getDefaultAdapter(activity)
    private val clock = Handler(Looper.getMainLooper())
    private val turn = Runnable { flip() }
    private val service = ComponentName(activity, CardService::class.java)
    private var role: String? = null
    private var resumed = false
    private var reading = false
    private var swaps = Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM

    /** "si", "spento" o "no": serve anche saper fare la tessera. */
    fun state(): String = when {
        adapter == null || !activity.packageManager.hasSystemFeature(PackageManager.FEATURE_NFC_HOST_CARD_EMULATION) -> "no"
        !adapter.isEnabled -> "spento"
        else -> "si"
    }

    fun start(newRole: String, sheet: String) {
        stop()
        role = newRole
        done = false
        busy = false
        synchronized(diary) { diary.clear() }
        note("${Build.MODEL}, Android ${Build.VERSION.RELEASE}, $newRole")
        Touch.sheet = sheet
        got = { done = true; note("foglio ricevuto"); run("Germoglio.foglio(${Bridge.literal(it)})") }
        near = { run("Germoglio.vicini($it)") }
        if (resumed) listen()
    }

    fun update(sheet: String) { if (role != null) Touch.sheet = sheet }

    fun stop() {
        if (resumed) rest()
        role = null
        Touch.sheet = null
        got = {}
        near = {}
    }

    fun resume() { resumed = true; if (role != null) listen() }
    fun pause() { if (role != null) note("pagina coperta"); rest(); resumed = false }

    private fun listen() {
        val nfc = adapter?.takeIf { it.isEnabled } ?: return
        val cards = CardEmulation.getInstance(nfc)
        val chosen = cards.setPreferredService(activity, service)
        note("tessera ${if (chosen) "preferita" else "non preferita"}, ${if (cards.isDefaultServiceForAid(service, AID)) "scelta" else "non scelta"} da Android")
        become(nfc, role != OFFERS, pure = false)
        if (swaps) clock.postDelayed(turn, FIRST)
    }

    private fun rest() {
        clock.removeCallbacks(turn)
        val nfc = adapter ?: return
        if (role == null) return
        leave(nfc)
        CardEmulation.getInstance(nfc).unsetPreferredService(activity)
    }

    private fun flip() {
        val nfc = adapter?.takeIf { it.isEnabled } ?: return
        if (role == null || !resumed) return
        // A metà di un passaggio non si tocca niente.
        if (!busy) { leave(nfc); become(nfc, !reading, pure = true) }
        if (swaps) clock.postDelayed(turn, Random.nextLong(1500, 3000))
    }

    /** [pure]: solo tessera, senza cercare altre tessere. Così due telefoni che fanno la stessa parte non si leggono a vicenda. */
    private fun become(nfc: NfcAdapter, reader: Boolean, pure: Boolean) {
        reading = reader
        note(if (reader) "leggo" else "faccio la tessera")
        if (reader) {
            // Mentre legge, questo telefono non fa la tessera: i ruoli non si confondono.
            var flags = NfcAdapter.FLAG_READER_NFC_A or NfcAdapter.FLAG_READER_NFC_B or NfcAdapter.FLAG_READER_SKIP_NDEF_CHECK
            if (done) flags = flags or NfcAdapter.FLAG_READER_NO_PLATFORM_SOUNDS
            nfc.enableReaderMode(activity, ::read, flags, Bundle().apply { putInt(NfcAdapter.EXTRA_READER_PRESENCE_CHECK_DELAY, 1000) })
        } else if (pure && Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) {
            try {
                nfc.setDiscoveryTechnology(activity, NfcAdapter.FLAG_READER_DISABLE, NfcAdapter.FLAG_LISTEN_KEEP)
            } catch (e: RuntimeException) { // questo telefono non sa farlo: resta nella parte di partenza
                note("non so alternare: ${e.javaClass.simpleName}")
                swaps = false
                if (role != OFFERS) become(nfc, reader = true, pure = false)
            }
        }
    }

    private fun leave(nfc: NfcAdapter) {
        if (reading) nfc.disableReaderMode(activity)
        else if (swaps && Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) try { nfc.resetDiscoveryTechnology(activity) } catch (_: RuntimeException) { swaps = false }
    }

    /** Su un filo di Android, non su quello dello schermo: può aspettare le risposte. */
    private fun read(tag: Tag) {
        val card = IsoDep.get(tag)
        if (card == null) {
            note("sentita un'etichetta: ${tag.techList.joinToString { it.substringAfterLast('.') }}")
            return tell("Ho sentito una carta o un'etichetta, non l'altro telefono: togli le carte dalle custodie")
        }
        busy = true
        try {
            // Un contatto incerto si riprova subito, senza chiedere di staccare e riavvicinare.
            for (attempt in 1..TRIES) {
                val mine = sheet ?: return
                val why = try {
                    note("sentito, prova $attempt")
                    card.use {
                        it.connect()
                        it.timeout = 3000
                        got(TapReader(it::transceive, throttled()).swap(mine))
                    }
                    return
                } catch (e: TapReader.NoOffer) {
                    note("risposta ${e.code}")
                    e.message!!
                } catch (e: TapReader.OtherVersion) {
                    return tell(e.message!!)
                } catch (e: IOException) {
                    note("interrotto: ${e.javaClass.simpleName}")
                    ""
                } catch (_: SecurityException) { // la tessera è sparita ed è stata sostituita da un'altra
                    note("tessera cambiata")
                    return tell("")
                }
                if (attempt == TRIES) tell(why) else Thread.sleep(200)
            }
        } finally {
            busy = false
        }
    }

    private fun tell(why: String) = run("Germoglio.staccati(${Bridge.literal(why)})")

    companion object {
        const val OFFERS = "offre"
        private const val FIRST = 6000L
        private const val TRIES = 3
        private val AID = Tap.AID.joinToString("") { "%02X".format(it) }

        // Il servizio della tessera lo crea Android: il foglio e le risposte passano da qui.
        @Volatile
        var sheet: String? = null
        @Volatile
        var got: (String) -> Unit = {}
        @Volatile
        var near: (Int) -> Unit = {}
        /** Un passaggio è in corso, da una parte o dall'altra. */
        @Volatile
        var busy = false
        @Volatile
        private var done = false

        /** Le ultime cose successe, per capire a distanza che cosa non va: nessun nome e niente del giardino. */
        private val diary = ArrayDeque<String>()
        fun note(what: String) = synchronized(diary) {
            diary.addLast("${SimpleDateFormat("HH:mm:ss", Locale.ITALY).format(Date())} $what")
            if (diary.size > 60) diary.removeAt(2) // le prime due righe dicono che telefono è
        }
        fun diary(): String = synchronized(diary) { diary.joinToString("\n") }

        /** Alla pagina basta un aggiornamento ogni dieci per cento. */
        fun throttled(): (Int) -> Unit {
            var last = -1
            return { if (it / 10 != last) { last = it / 10; near(it) } }
        }
    }
}

/** La tessera: risponde solo mentre qualcuno offre un Germoglio dalla pagina degli scambi. */
class CardService : HostApduService() {
    private var step = Touch.throttled()
    private val card = TapCard({ Touch.sheet }, { Touch.got(it) }, { step(it) })

    override fun processCommandApdu(commandApdu: ByteArray, extras: Bundle?): ByteArray {
        if (!Touch.busy) Touch.note("mi hanno letto")
        Touch.busy = true
        return card.answer(commandApdu)
    }

    override fun onDeactivated(reason: Int) {
        Touch.busy = false
        step = Touch.throttled()
        Touch.note(if (reason == DEACTIVATION_LINK_LOSS) "staccati" else "scelta un'altra tessera")
        if (card.lost()) Touch.near(-1)
    }
}
