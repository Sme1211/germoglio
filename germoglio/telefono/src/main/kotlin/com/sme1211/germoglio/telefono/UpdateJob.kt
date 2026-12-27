package com.sme1211.germoglio.telefono

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.app.NotificationCompat
import com.sme1211.germoglio.core.AppUpdate
import kotlinx.serialization.SerializationException
import java.io.IOException

/** Una volta al giorno, quando c'è rete, guarda se è uscita una versione nuova. Lo dice con una notifica sola per versione. */
class UpdateJob : JobService() {
    override fun onStartJob(params: JobParameters): Boolean {
        Thread {
            try { Game(this).look()?.let { found(this, it) } } catch (_: IOException) { } catch (_: SerializationException) { }
            jobFinished(params, false)
        }.start()
        return true
    }

    override fun onStopJob(params: JobParameters) = false

    companion object {
        private const val JOB = 11
        private const val CHANNEL = "versioni"
        private const val TAG = "versione"
        private const val DAY = 24 * 3600_000L

        private fun store(context: Context) = context.applicationContext.getSharedPreferences("versioni", Context.MODE_PRIVATE)

        /** L'ultima versione nuova vista mentre l'app era chiusa; 0 se non c'è. */
        fun seen(context: Context): Int = store(context).getInt("vista", 0).takeIf { it > BuildConfig.VERSION_CODE } ?: 0

        fun plan(context: Context) {
            if (BuildConfig.AGGIORNAMENTI.isEmpty()) return
            val jobs = context.getSystemService(JobScheduler::class.java)
            if (jobs.getPendingJob(JOB) != null) return
            jobs.schedule(JobInfo.Builder(JOB, ComponentName(context, UpdateJob::class.java)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(DAY).setPersisted(true).build())
        }

        /** Chi apre l'app la trova scritta lì: la notifica ha fatto il suo lavoro. */
        fun clear(context: Context) = manager(context).cancel(TAG, 0)

        private fun manager(context: Context) = context.getSystemService(NotificationManager::class.java)

        fun found(context: Context, u: AppUpdate) {
            if (store(context).getInt("vista", 0) >= u.codice) return
            store(context).edit().putInt("vista", u.codice).apply()
            val m = manager(context)
            if (m.getNotificationChannel(CHANNEL) == null) m.createNotificationChannel(NotificationChannel(CHANNEL, "Versioni nuove", NotificationManager.IMPORTANCE_LOW).apply { description = "Quando esce una versione nuova di Germoglio" })
            val flags = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
            val text = u.novita.firstOrNull() ?: "Aprimi per vedere le novità"
            val note = NotificationCompat.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_avviso)
                .setContentTitle("Germoglio ${u.nome} è uscito")
                .setContentText(text)
                .setStyle(NotificationCompat.BigTextStyle().bigText(text))
                .setContentIntent(PendingIntent.getActivity(context, 12, Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), flags))
                .addAction(0, "Pagina di Germoglio", PendingIntent.getActivity(context, 13, Intent(Intent.ACTION_VIEW, Uri.parse(Game.PAGE)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), flags))
                .setAutoCancel(true)
            try { m.notify(TAG, 0, note.build()) } catch (_: SecurityException) { }
        }
    }
}
