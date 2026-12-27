package com.sme1211.germoglio.telefono

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import androidx.core.app.NotificationCompat
import com.sme1211.germoglio.core.Call
import com.sme1211.germoglio.core.CallAsk
import com.sme1211.germoglio.core.CallBook
import com.sme1211.germoglio.core.CallButton
import com.sme1211.germoglio.core.CallReply
import com.sme1211.germoglio.core.GermoglioJson
import com.sme1211.germoglio.core.WristAsk
import com.sme1211.germoglio.core.WristReply
import kotlinx.serialization.SerializationException
import kotlinx.serialization.encodeToString
import java.io.File
import java.io.IOException

/**
 * I Germogli che chiamano ad app chiusa. Chi chiama, quando e perché lo decide la pagina (comune/richiami.js); qui si aspetta
 * l'ora, si mostra l'avviso e si consegnano i tasti toccati. Per rispondere si apre la pagina in tasca, la stessa dell'orologio.
 */
object Calls {
    private const val CHANNEL = "germogli"
    private const val CHECK = "com.sme1211.germoglio.CHIAMA"
    private const val TAP = "com.sme1211.germoglio.RISPONDE."
    private const val TAG = "richiamo"
    /** Il piano fatto prima della 1.0 stava in "libro": non vale più, perché da allora gli avvisi si accendono a mano. */
    private const val BOOK = "piano"
    private const val OPEN = "apri"
    /** Android lascia un minuto a chi lavora in silenzio: meglio finire prima. */
    private const val PATIENCE = 50_000L
    private val NAME = Regex("[A-Za-z0-9-]{1,90}")
    private val lock = Any()

    /** Il giardino è davanti agli occhi: nessuno ha bisogno di chiamare. */
    @Volatile
    var watching = false

    private fun store(context: Context) = context.applicationContext.getSharedPreferences("richiami", Context.MODE_PRIVATE)
    private fun <T> book(context: Context, change: (CallBook) -> Pair<CallBook, T>): T = synchronized(lock) {
        val was = (try { store(context).getString(BOOK, null)?.let { GermoglioJson.decodeFromString<CallBook>(it) } } catch (_: SerializationException) { null }) ?: CallBook()
        val (next, out) = change(was)
        if (next != was) store(context).edit().remove("libro").putString(BOOK, GermoglioJson.encodeToString(next)).commit()
        schedule(context, next)
        out
    }

    fun set(context: Context, json: String): Boolean {
        val calls = try { GermoglioJson.decodeFromString<List<Call>>(json) } catch (_: IllegalArgumentException) { return false }
        book(context) { it.replace(calls) to Unit }
        return true
    }

    /** È ora, oppure il telefono si è riacceso. */
    fun check(context: Context) {
        val now = book(context) { was -> val (next, call) = was.due(System.currentTimeMillis()); if (call == null || watching) next to null else next.copy(shown = call) to call }
        if (now != null) show(context, now)
    }

    /** Un avviso subito, per vedere com'è. */
    fun trial(context: Context, json: String) {
        val call = try { GermoglioJson.decodeFromString<Call>(json) } catch (_: IllegalArgumentException) { return }
        book(context) { it.copy(shown = call) to Unit }
        show(context, call)
    }

    /** La persona ha aperto il giardino: l'avviso ha fatto il suo lavoro. */
    fun seen(context: Context) = manager(context).cancel(TAG, 0)

    private fun manager(context: Context) = context.getSystemService(NotificationManager::class.java)

    /** Android lascia mostrare gli avvisi? */
    fun allowed(context: Context) = manager(context).run { areNotificationsEnabled() && getNotificationChannel(CHANNEL)?.importance != NotificationManager.IMPORTANCE_NONE }

    /** Senza fretta: Android sceglie il momento che consuma meno, anche qualche minuto dopo. */
    private fun schedule(context: Context, book: CallBook) {
        val alarms = context.getSystemService(AlarmManager::class.java)
        val wake = PendingIntent.getBroadcast(context, 3, Intent(CHECK).setClass(context, CallReceiver::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val at = book.next()
        if (at == null) alarms.cancel(wake) else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, wake)
    }

    // ---------- ritratti ----------
    private fun portrait(context: Context, name: String): File? = if (NAME.matches(name)) File(File(context.filesDir, "ritratti").apply { mkdirs() }, "$name.png") else null
    fun hasPortrait(context: Context, name: String) = portrait(context, name)?.isFile == true
    fun keepPortrait(context: Context, name: String, data: String): Boolean {
        val file = portrait(context, name) ?: return false
        if (data.length > 600_000) return false
        return try {
            file.writeBytes(Base64.decode(data, Base64.DEFAULT))
            file.parentFile?.listFiles()?.sortedByDescending { it.lastModified() }?.drop(80)?.forEach { it.delete() }
            true
        } catch (_: IOException) { false } catch (_: IllegalArgumentException) { false }
    }

    // ---------- l'avviso ----------
    private fun show(context: Context, call: Call, busy: Boolean = false, quiet: Boolean = false) {
        val m = manager(context)
        if (m.getNotificationChannel(CHANNEL) == null) m.createNotificationChannel(NotificationChannel(CHANNEL, "Germogli", NotificationManager.IMPORTANCE_DEFAULT).apply { description = "Quando hanno fame, sete, sonno, paura di un temporale, o voglia di vederti" })
        val note = NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_avviso)
            .setContentTitle(call.titolo)
            .setContentText(call.testo)
            .setStyle(NotificationCompat.BigTextStyle().bigText(call.testo))
            .setContentIntent(open(context))
            .setAutoCancel(true)
            .setOnlyAlertOnce(quiet)
            .setCategory(NotificationCompat.CATEGORY_SOCIAL)
        if (NAME.matches(call.ritratto)) portrait(context, call.ritratto)?.takeIf { it.isFile }?.let { note.setLargeIcon(BitmapFactory.decodeFile(it.path)) }
        if (busy) note.setProgress(0, 0, true) else for (b in call.azioni.take(3)) note.addAction(button(context, call, b))
        try { m.notify(TAG, 0, note.build()) } catch (_: SecurityException) { }
    }

    private fun button(context: Context, call: Call, b: CallButton): NotificationCompat.Action {
        if (b.k == OPEN) return NotificationCompat.Action(0, b.t, open(context))
        val intent = Intent(TAP + b.k).setClass(context, CallReceiver::class.java).setData(Uri.fromParts("germoglio", call.id, null))
        return NotificationCompat.Action(0, b.t, PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
    }

    private fun open(context: Context): PendingIntent = PendingIntent.getActivity(context, 4, Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    // ---------- i tasti ----------
    fun receive(context: Context, intent: Intent, later: () -> BroadcastReceiver.PendingResult) {
        val action = intent.action ?: return
        if (!action.startsWith(TAP)) return check(context)
        val id = intent.data?.schemeSpecificPart ?: return
        val call = book(context) { it to it.shown }?.takeIf { it.id == id } ?: return seen(context)
        val result = later()
        show(context, call.copy(testo = "Un attimo"), busy = true, quiet = true)
        Wrist.ask(context, WristAsk("POST", "/api/richiamo", GermoglioJson.encodeToString(CallAsk(action.removePrefix(TAP), call.tipo, call.chi))), PATIENCE) { got ->
            val next = book(context) { was -> val n = was.answered(id, read(got)); n to n.shown }
            if (next != null && next.id == id) show(context, next, quiet = true)
            result.finish()
        }
    }

    private fun read(got: WristReply): CallReply {
        val reply = try { GermoglioJson.decodeFromString<CallReply>(got.t) } catch (_: IllegalArgumentException) { CallReply(errore = "Non ho capito la risposta") }
        return if (got.s == 200 && reply.errore.isEmpty()) reply else CallReply("Non ci sono riuscito", reply.errore.ifEmpty { "Riprova dal giardino" }, listOf(CallButton(OPEN, "Apri il giardino")))
    }
}

/** L'ora di un avviso, i suoi tasti, telefono riacceso, app aggiornata. */
class CallReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) = Calls.receive(context, intent) { goAsync() }
}
