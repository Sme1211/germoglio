package com.sme1211.germoglio.passi

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.SystemClock
import android.util.Log
import androidx.concurrent.futures.await
import androidx.health.services.client.HealthServices
import androidx.health.services.client.PassiveListenerService
import androidx.health.services.client.data.DataPointContainer
import androidx.health.services.client.data.DataType
import androidx.health.services.client.data.PassiveListenerConfig
import androidx.health.services.client.data.UserActivityInfo
import androidx.health.services.client.data.UserActivityState
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.sme1211.germoglio.data.Home
import kotlinx.coroutines.CancellationException
import java.time.Duration
import java.time.Instant
import java.time.ZoneId
import java.time.ZonedDateTime
import java.util.concurrent.TimeUnit

private const val TAG = "Germoglio"

/** Passi e piani li conta già l'orologio (Health Services): qui si chiede solo di essere avvisati. */
object Steps {
    const val PERMISSION = Manifest.permission.ACTIVITY_RECOGNITION

    fun allowed(context: Context): Boolean =
        context.checkSelfPermission(PERMISSION) == PackageManager.PERMISSION_GRANTED

    /** Vero se l'orologio può dare almeno i passi del giorno. */
    suspend fun register(context: Context): Boolean {
        if (!allowed(context)) return false
        return try {
            val client = HealthServices.getClient(context).passiveMonitoringClient
            val can = client.getCapabilitiesAsync().await()
            val supported = can.supportedDataTypesPassiveMonitoring
            val sleep = UserActivityState.USER_ACTIVITY_ASLEEP in can.supportedUserActivityStates
            val wanted = supported.filter { it == DataType.STEPS_DAILY || it == DataType.FLOORS_DAILY || it == DataType.STEPS }.toSet()
            Log.i(TAG, "Dati disponibili: ${wanted.map { it.name }}, sonno: $sleep")
            if (DataType.STEPS_DAILY !in wanted) return false
            client.setPassiveListenerServiceAsync(
                StepsService::class.java,
                PassiveListenerConfig.builder().setDataTypes(wanted).setShouldUserActivityInfoBeRequested(sleep).build(),
            ).await()
            true
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "Passi non disponibili", e)
            false
        }
    }

    /** Chiede subito i dati in attesa, per mostrare il numero giusto quando si apre l'app. */
    suspend fun flush(context: Context) {
        if (!allowed(context)) return
        try {
            HealthServices.getClient(context).passiveMonitoringClient.flushAsync().await()
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "Aggiornamento immediato non riuscito", e)
        }
    }

    fun schedule(context: Context) {
        val work = PeriodicWorkRequestBuilder<SyncWorker>(30, TimeUnit.MINUTES)
            // Il telefono si raggiunge via Bluetooth: per lui non serve una rete.
            .setConstraints(Constraints.Builder().setRequiredNetworkType(if (Home.state.value.byPhone) NetworkType.NOT_REQUIRED else NetworkType.CONNECTED).build())
            .build()
        WorkManager.getInstance(context).enqueueUniquePeriodicWork("casa", ExistingPeriodicWorkPolicy.UPDATE, work)
    }
}

class StepsService : PassiveListenerService() {
    /** Serve solo a sapere quanto hai dormito: i Germogli hanno le loro idee in proposito. */
    override fun onUserActivityInfoReceived(info: UserActivityInfo) {
        Home.init(applicationContext)
        val asleep = info.userActivityState == UserActivityState.USER_ACTIVITY_ASLEEP
        val at = info.stateChangeTime
        Home.editLedger { it.sleep(asleep, at.toEpochMilli(), at.atZone(ZoneId.systemDefault()).toLocalDate().toString()) }
    }

    override fun onNewDataPointsReceived(dataPoints: DataPointContainer) {
        Home.init(applicationContext)
        val boot = Instant.ofEpochMilli(System.currentTimeMillis() - SystemClock.elapsedRealtime())
        fun time(sinceBoot: Duration): ZonedDateTime = boot.plus(sinceBoot).atZone(ZoneId.systemDefault())
        val steps = dataPoints.getData(DataType.STEPS_DAILY)
        val floors = dataPoints.getData(DataType.FLOORS_DAILY)
        val walks = dataPoints.getData(DataType.STEPS)
        if (steps.isEmpty() && floors.isEmpty() && walks.isEmpty()) return
        Home.editLedger { start ->
            var l = start
            for (p in steps) time(p.endDurationFromBoot).let { l = l.steps(it.toLocalDate().toString(), it.hour, p.value.toInt()) }
            for (p in floors) l = l.floors(time(p.endDurationFromBoot).toLocalDate().toString(), p.value)
            for (p in walks) {
                val seconds = p.endDurationFromBoot.minus(p.startDurationFromBoot).seconds
                l = l.walk(time(p.endDurationFromBoot).toLocalDate().toString(), p.value, seconds)
            }
            l
        }
    }
}

/** Ogni mezz'ora, se c'è rete: rinnova la richiesta dei passi e allinea la casa. */
class SyncWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        Home.init(applicationContext)
        Steps.register(applicationContext)
        if (Home.state.value.byPhone) {
            if (Home.sync(wifi = false)) Home.today()
            return Result.success()
        }
        // Accendere il Wi-Fi costa batteria: in background si fa al massimo ogni tre ore.
        val old = System.currentTimeMillis() - maxOf(Home.state.value.lastSync, lastTry) > 3 * 3_600_000L
        if (old) lastTry = System.currentTimeMillis()
        Home.sync(wifi = old)
        return Result.success()
    }

    private companion object {
        @Volatile
        var lastTry = 0L
    }
}

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED && intent.action != Intent.ACTION_MY_PACKAGE_REPLACED) return
        // La registrazione può durare più dei 10 secondi concessi qui: la fa WorkManager.
        WorkManager.getInstance(context).enqueueUniqueWork("avvio", ExistingWorkPolicy.REPLACE, OneTimeWorkRequestBuilder<SyncWorker>().build())
    }
}
