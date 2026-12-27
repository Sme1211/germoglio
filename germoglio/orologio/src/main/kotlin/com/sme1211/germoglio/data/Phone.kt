package com.sme1211.germoglio.data

import android.content.Context
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.tasks.Task
import com.google.android.gms.wearable.CapabilityClient
import com.google.android.gms.wearable.Wearable
import com.sme1211.germoglio.core.WristAsk
import com.sme1211.germoglio.core.WristMail
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull
import java.io.IOException
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/** Il telefono, via Bluetooth: riceve le stesse domande del server di casa e risponde anche con l'app chiusa. */
object Phone {
    private const val PATIENCE = 58_000L

    /** Il telefono collegato che ha l'app Germoglio, il più vicino se ce n'è più di uno. */
    private suspend fun find(context: Context): String? {
        val found = wait(Wearable.getCapabilityClient(context).getCapability(WristMail.PHONE, CapabilityClient.FILTER_REACHABLE)).nodes
        return (found.firstOrNull { it.isNearby } ?: found.firstOrNull())?.id
    }

    suspend fun near(context: Context): Boolean = try { withTimeoutOrNull(5_000) { find(context) } != null } catch (_: IOException) { false }

    suspend fun ask(context: Context, method: String, path: String, body: String = ""): String {
        val packed = WristMail.pack(WristAsk(method, path, body)) ?: throw IOException("Domanda troppo lunga")
        val answer = withTimeoutOrNull(PATIENCE) {
            val node = find(context) ?: throw IOException("Telefono lontano, o senza Germoglio")
            wait(Wearable.getMessageClient(context).sendRequest(node, WristMail.PATH, packed))
        } ?: throw IOException("Il telefono non risponde")
        val reply = WristMail.reply(answer) ?: throw IOException("Risposta non valida")
        if (reply.s != 200) throw HttpError(reply.s, reply.t)
        return reply.t
    }

    private suspend fun <T> wait(task: Task<T>): T = suspendCancellableCoroutine { cont ->
        task.addOnCompleteListener { t ->
            val e = t.exception
            when {
                !cont.isActive -> Unit
                t.isSuccessful -> cont.resume(t.result)
                // Senza servizi di Google, o con il telefono spento: per chi chiama è solo "non raggiungibile".
                e is ApiException || e == null -> cont.resumeWithException(IOException("Telefono non raggiungibile", e))
                e is CancellationException -> cont.resumeWithException(IOException(e))
                else -> cont.resumeWithException(if (e is IOException) e else IOException(e))
            }
        }
    }
}
