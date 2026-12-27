package com.sme1211.germoglio.telefono

import android.content.Context
import com.sme1211.germoglio.core.AppUpdate
import com.sme1211.germoglio.core.GermoglioJson
import com.sme1211.germoglio.core.Safe
import com.sme1211.germoglio.core.Updates
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.util.concurrent.TimeUnit

/**
 * Le pagine del gioco, che stanno dentro l'app, e la versione nuova, quando esce. Da Internet arriva solo un APK intero:
 * Android lo installa sopra solo se la firma è la stessa. Pagine sciolte no: non sarebbero firmate da nessuno.
 */
class Game(context: Context) {
    private val app = context.applicationContext
    val number = app.assets.open("gioco/versione.json").bufferedReader().use { GermoglioJson.parseToJsonElement(it.readText()).jsonObject.getValue("numero").jsonPrimitive.int }

    fun file(path: String): InputStream? {
        if (!Safe.file(path)) return null
        return try { app.assets.open("gioco/$path") } catch (_: IOException) { null }
    }

    /** La versione pubblicata, se è più nuova di questa. */
    fun look(): AppUpdate? {
        val updates = GermoglioJson.decodeFromString<Updates>(get(LATEST, 200_000).decodeToString())
        return updates.app?.takeIf { it.codice > BuildConfig.VERSION_CODE }
    }

    /** Scarica l'APK nuovo e lo controlla; l'installazione la conferma sempre chi usa il telefono. */
    fun downloadApp(u: AppUpdate, progress: (Int) -> Unit): File {
        if (!Safe.download(u.url, BuildConfig.AGGIORNAMENTI)) throw IOException("Indirizzo non valido")
        val bytes = get(u.url.removePrefix(BuildConfig.AGGIORNAMENTI), 80_000_000, progress)
        if (Safe.sha256(bytes) != u.sha256) throw IOException("File rovinato, riprova")
        val dir = File(app.cacheDir, "aggiornamento").apply { deleteRecursively(); mkdirs() }
        return File(dir, "germoglio.apk").apply { writeBytes(bytes) }
    }

    private fun get(name: String, max: Int, progress: (Int) -> Unit = {}): ByteArray =
        HTTP.newCall(Request.Builder().url(BuildConfig.AGGIORNAMENTI + name).build()).execute().use { res ->
            if (!res.isSuccessful) throw IOException("Risposta ${res.code}")
            val body = res.body!!
            val size = body.contentLength()
            if (size > max) throw IOException("File troppo grande")
            val out = java.io.ByteArrayOutputStream(if (size > 0) size.toInt() else 65_536)
            val buffer = ByteArray(65_536)
            var shown = -1
            body.byteStream().use { input ->
                while (true) {
                    val n = input.read(buffer)
                    if (n < 0) break
                    out.write(buffer, 0, n)
                    if (out.size() > max) throw IOException("File troppo grande")
                    val percent = if (size > 0) (out.size() * 100L / size).toInt() else 0
                    if (percent / 5 != shown) { shown = percent / 5; progress(percent) }
                }
            }
            out.toByteArray()
        }

    companion object {
        private const val LATEST = "latest/download/aggiornamenti.json"
        /** La pagina con i file, le novità e le istruzioni. */
        const val PAGE = BuildConfig.AGGIORNAMENTI + "latest"
        // Solo https, anche se una risposta manda altrove.
        val HTTP: OkHttpClient = OkHttpClient.Builder().followSslRedirects(false).connectTimeout(10, TimeUnit.SECONDS).readTimeout(30, TimeUnit.SECONDS).build()
    }
}
