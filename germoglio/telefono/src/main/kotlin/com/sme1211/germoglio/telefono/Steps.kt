package com.sme1211.germoglio.telefono

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.os.SystemClock
import androidx.core.content.ContextCompat
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.sme1211.germoglio.core.GermoglioJson
import com.sme1211.germoglio.core.Pocket
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.encodeToString
import java.time.ZoneId
import java.util.concurrent.TimeUnit

/**
 * I passi del telefono. Il contapassi è un pezzo a parte che consuma pochissimo: l'app legge il suo
 * numero ogni quarto d'ora, e di continuo quando è aperta.
 */
class Steps(context: Context) {
    private val app = context.applicationContext
    private val files = Files(app)
    private val manager = app.getSystemService(SensorManager::class.java)
    private val sensor: Sensor? = manager?.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)
    private var live: SensorEventListener? = null

    val exists get() = sensor != null
    val allowed get() = Build.VERSION.SDK_INT < Build.VERSION_CODES.Q ||
        ContextCompat.checkSelfPermission(app, Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED

    fun pocket(): Pocket = runCatching { GermoglioJson.decodeFromString<Pocket>(files.read(FILE)) }.getOrDefault(Pocket())

    private fun record(event: SensorEvent) = synchronized(LOCK) {
        val now = System.currentTimeMillis()
        val next = pocket().read(event.values[0].toLong(), now, now - SystemClock.elapsedRealtime(), ZoneId.systemDefault())
        files.write(FILE, GermoglioJson.encodeToString(next))
    }

    /** Segue i passi mentre l'app è aperta; [news] parte al massimo ogni dieci secondi. */
    fun follow(news: () -> Unit) {
        if (live != null || !allowed) return
        val listener = object : SensorEventListener {
            var last = 0L
            override fun onSensorChanged(event: SensorEvent) {
                val now = SystemClock.elapsedRealtime()
                if (last != 0L && now - last < 10_000) return
                last = now
                record(event)
                news()
            }

            override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
        }
        if (manager?.registerListener(listener, sensor ?: return, SensorManager.SENSOR_DELAY_NORMAL) == true) live = listener
        schedule()
    }

    fun rest() {
        live?.let { manager?.unregisterListener(it) }
        live = null
    }

    /** Una lettura sola, con l'app chiusa. */
    suspend fun readOnce() {
        if (!allowed) return
        val first = CompletableDeferred<Unit>()
        val listener = object : SensorEventListener {
            override fun onSensorChanged(event: SensorEvent) {
                if (first.isCompleted) return
                record(event)
                first.complete(Unit)
            }

            override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
        }
        if (manager?.registerListener(listener, sensor ?: return, SensorManager.SENSOR_DELAY_NORMAL) != true) return
        try { withTimeoutOrNull(8_000) { first.await() } } finally { manager.unregisterListener(listener) }
    }

    private fun schedule() {
        WorkManager.getInstance(app).enqueueUniquePeriodicWork(
            "passi", ExistingPeriodicWorkPolicy.KEEP,
            PeriodicWorkRequestBuilder<StepsWorker>(15, TimeUnit.MINUTES).build(),
        )
    }

    private companion object {
        const val FILE = "passi"
        val LOCK = Any()
    }
}

class StepsWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        Steps(applicationContext).readOnce()
        return Result.success()
    }
}
