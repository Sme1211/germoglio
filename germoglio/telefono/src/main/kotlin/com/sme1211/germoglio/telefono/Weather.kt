package com.sme1211.germoglio.telefono

import android.content.Context
import androidx.core.content.edit
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.sme1211.germoglio.core.Forecast
import com.sme1211.germoglio.core.GermoglioJson
import com.sme1211.germoglio.core.WristAsk
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.IOException
import java.util.concurrent.TimeUnit

/**
 * Il tempo del posto scelto, da Open-Meteo: gratis, senza chiave e senza iscrizione. Escono solo il nome cercato e le coordinate
 * arrotondate del posto scelto; la posizione del telefono non si chiede mai. La pagina legge il file "meteo".
 */
class Weather(context: Context) {
    private val app = context.applicationContext
    private val store = app.getSharedPreferences("meteo", Context.MODE_PRIVATE)
    private val files = Files(app)

    /** {"nome","lat","lon"}, oppure vuoto. */
    val place: String get() = store.getString("luogo", null) ?: ""

    fun search(name: String): Pair<Int, String> = get("${BuildConfig.LUOGHI}/v1/search".toHttpUrl().newBuilder().addQueryParameter("name", name.take(80)).addQueryParameter("count", "6").addQueryParameter("language", "it").build().toString())

    fun choose(json: String): Boolean {
        if (json.isEmpty()) {
            store.edit { remove("luogo"); remove("temporali") }
            files.write(FILE, "")
            WorkManager.getInstance(app).cancelUniqueWork(WORK)
            page?.invoke()
            return true
        }
        val x = try { GermoglioJson.parseToJsonElement(json).jsonObject } catch (_: SerializationException) { return false } catch (_: IllegalArgumentException) { return false }
        val name = x["nome"]?.jsonPrimitive?.contentOrNull?.take(80) ?: return false
        val lat = x["lat"]?.jsonPrimitive?.doubleOrNull?.takeIf { it in -90.0..90.0 } ?: return false
        val lon = x["lon"]?.jsonPrimitive?.doubleOrNull?.takeIf { it in -180.0..180.0 } ?: return false
        store.edit { putString("luogo", buildJsonObject { put("nome", name); put("lat", Forecast.round(lat)); put("lon", Forecast.round(lon)) }.toString()) }
        files.write(FILE, "")
        follow(app, now = true)
        return true
    }

    /** Falso se non c'è rete. Se cambiano le ore di temporale, chi ha paura rifà i suoi conti. */
    fun refresh(): Boolean {
        val where = place.ifEmpty { return true }
        val x = GermoglioJson.parseToJsonElement(where).jsonObject
        val (status, text) = get(BuildConfig.METEO + Forecast.path(x.getValue("lat").jsonPrimitive.content.toDouble(), x.getValue("lon").jsonPrimitive.content.toDouble()))
        val now = System.currentTimeMillis()
        val storms = if (status == 200) Forecast.storms(text, now - HOUR, now + 36 * HOUR) else null
        if (storms == null || where != place) return false
        val before = store.getString("temporali", null)
        files.write(FILE, """{"at":$now,"luogo":$where,"dati":$text}""")
        val after = storms.joinToString(",")
        store.edit { putString("temporali", after) }
        if (before != after && !Calls.watching) Wrist.ask(app, WristAsk("POST", "/api/piano", "{}")) { }
        page?.invoke()
        return true
    }

    private fun get(url: String): Pair<Int, String> = try { HTTP.newCall(Request.Builder().url(url).build()).execute().use { it.code to it.body!!.string() } } catch (_: IOException) { 0 to "" }

    companion object {
        private const val FILE = "meteo"
        private const val WORK = "meteo"
        private const val HOUR = 3_600_000L
        private val HTTP: OkHttpClient = OkHttpClient.Builder().connectTimeout(8, TimeUnit.SECONDS).readTimeout(15, TimeUnit.SECONDS).callTimeout(25, TimeUnit.SECONDS).build()

        /** Il giardino aperto, se c'è: gli si dice che il cielo è cambiato. */
        @Volatile
        var page: (() -> Unit)? = null

        /** Ogni tre ore, solo con la rete e solo se un posto è stato scelto. */
        fun follow(context: Context, now: Boolean = false) {
            if (Weather(context).place.isEmpty()) return
            val work = PeriodicWorkRequestBuilder<WeatherWork>(3, TimeUnit.HOURS).setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build()
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(WORK, if (now) ExistingPeriodicWorkPolicy.CANCEL_AND_REENQUEUE else ExistingPeriodicWorkPolicy.KEEP, work)
        }
    }
}

class WeatherWork(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result = if (kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) { Weather(applicationContext).refresh() }) Result.success() else Result.retry()
}
