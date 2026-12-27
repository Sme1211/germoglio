package com.sme1211.germoglio.data

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull
import okhttp3.Call
import okhttp3.Callback
import okhttp3.Dns
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import java.io.IOException
import java.net.InetAddress
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/** Risposta di errore del server, con il suo messaggio. */
class HttpError(val code: Int, val body: String) : Exception("HTTP $code")

/**
 * Richieste verso il server dei Germogli, per chi ne ha uno in casa.
 *
 * Perché serve: quando il Galaxy Watch è collegato al telefono via Bluetooth, il traffico passa
 * dal telefono e gli indirizzi 192.168.x.x possono non essere raggiungibili. Con l'app aperta
 * chiediamo quindi a Wear OS di tenere acceso il Wi-Fi ([holdWifi]). In background proviamo la rete
 * attuale e accendiamo il Wi-Fi solo se chi chiama lo permette (wifi = true): fuori casa costerebbe batteria.
 */
object Lan {
    private val base: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(4, TimeUnit.SECONDS)
        .readTimeout(8, TimeUnit.SECONDS)
        .callTimeout(10, TimeUnit.SECONDS)
        .build()

    @Volatile
    private var lease: WifiLease? = null

    /** Tiene acceso il Wi-Fi mentre [block] gira (l'app è in primo piano). */
    suspend fun <T> holdWifi(context: Context, block: suspend () -> T): T {
        val l = WifiLease(context.applicationContext)
        l.start()
        lease = l
        try {
            return block()
        } finally {
            if (lease === l) lease = null
            l.release()
        }
    }

    suspend fun get(context: Context, url: String, token: String?, wifi: Boolean = true): String =
        call(context, Request.Builder().url(url).auth(token).get().build(), wifi)

    suspend fun post(context: Context, url: String, token: String?, json: String, wifi: Boolean = true): String =
        call(context, Request.Builder().url(url).auth(token).post(json.toRequestBody(JSON)).build(), wifi)

    private val JSON = "application/json; charset=utf-8".toMediaType()

    private fun Request.Builder.auth(token: String?) = apply {
        if (!token.isNullOrBlank()) header("Authorization", "Bearer $token")
    }

    private suspend fun call(context: Context, request: Request, wifi: Boolean): String {
        lease?.network?.let { return exec(clientFor(it), request) }
        return try {
            exec(base, request)
        } catch (e: IOException) {
            if (!wifi) throw e
            val temp = WifiLease(context.applicationContext)
            temp.start()
            try {
                val wifi = temp.await(7_000) ?: throw e
                exec(clientFor(wifi), request)
            } finally {
                temp.release()
            }
        }
    }

    private fun clientFor(network: Network): OkHttpClient = base.newBuilder()
        .socketFactory(network.socketFactory)
        .dns(object : Dns {
            override fun lookup(hostname: String): List<InetAddress> = network.getAllByName(hostname).toList()
        })
        .build()

    /** Richiesta asincrona: se la coroutine viene annullata (timeout della tile, app chiusa) si interrompe anche la rete. */
    private suspend fun exec(client: OkHttpClient, request: Request): String =
        suspendCancellableCoroutine { cont ->
            val call = client.newCall(request)
            cont.invokeOnCancellation { call.cancel() }
            call.enqueue(object : Callback {
                override fun onFailure(call: Call, e: IOException) {
                    if (cont.isActive) cont.resumeWithException(e)
                }

                override fun onResponse(call: Call, response: Response) {
                    response.use { r ->
                        try {
                            val body = r.body?.string().orEmpty()
                            if (!r.isSuccessful) cont.resumeWithException(HttpError(r.code, body)) else cont.resume(body)
                        } catch (e: IOException) {
                            if (cont.isActive) cont.resumeWithException(e)
                        }
                    }
                }
            })
        }
}

/** Richiesta di una rete Wi-Fi a Wear OS: finché non viene rilasciata, il Wi-Fi resta acceso. */
private class WifiLease(context: Context) {
    private val cm = context.getSystemService(ConnectivityManager::class.java)
    private val ready = CompletableDeferred<Network>()
    private var registered = false

    @Volatile
    var network: Network? = null
        private set

    private val callback = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(n: Network) {
            network = n
            ready.complete(n)
        }

        override fun onLost(n: Network) {
            if (network == n) network = null
        }
    }

    fun start() {
        try {
            cm.requestNetwork(
                NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_WIFI).build(),
                callback,
            )
            registered = true
        } catch (e: RuntimeException) {
            // Senza Wi-Fi configurato sull'orologio si resta sulla rete attuale.
        }
    }

    suspend fun await(timeoutMs: Long): Network? = withTimeoutOrNull(timeoutMs) { ready.await() }

    fun release() {
        if (registered) runCatching { cm.unregisterNetworkCallback(callback) }
        registered = false
    }
}
