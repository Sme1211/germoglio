package com.sme1211.germoglio.core

import kotlinx.serialization.Serializable
import java.time.Instant
import java.time.ZoneId

/**
 * I passi contati dal telefono. Il sensore dà un solo numero, i passi dall'accensione: qui diventano
 * totali per giorno, con la sera e il ritmo, usando lo stesso registro dell'orologio.
 */
@Serializable
data class Pocket(
    val ledger: Ledger = Ledger(),
    /** Ultimo numero letto dal sensore e quando; null finché non c'è una prima lettura. */
    val count: Long? = null,
    val at: Long = 0,
) {
    /** [bootAt] è quando si è acceso il telefono: da lì il sensore riparte da zero. */
    fun read(count: Long, at: Long, bootAt: Long, zone: ZoneId): Pocket {
        val last = this.count
        val next = copy(count = count, at = at)
        if (last == null || at <= this.at) return next
        val restarted = count < last || bootAt > this.at + 60_000
        val from = if (restarted) maxOf(this.at, bootAt) else this.at
        val steps = if (restarted) count else count - last
        if (steps <= 0 || at <= from) return next
        // Tra due letture può passare la mezzanotte o l'inizio della sera: i passi si dividono in proporzione.
        var l = ledger
        var start = from
        var given = 0L
        while (start < at) {
            val t = Instant.ofEpochMilli(start).atZone(zone)
            val day = t.toLocalDate()
            val edge = if (t.hour < Ledger.EVENING_HOUR) day.atTime(Ledger.EVENING_HOUR, 0) else day.plusDays(1).atStartOfDay()
            val end = minOf(at, edge.atZone(zone).toInstant().toEpochMilli().coerceAtLeast(start + 1))
            val upTo = steps * (end - from) / (at - from)
            val share = upTo - given
            if (share > 0) {
                val date = day.toString()
                val total = (l.day(date).steps + share).coerceAtMost(Ledger.MAX_STEPS.toLong()).toInt()
                l = l.steps(date, t.hour, total, exact = true).walk(date, share, (end - start) / 1000)
            }
            given = upTo
            start = end
        }
        return next.copy(ledger = l)
    }

    /** I giorni da raccontare alla pagina, dal più vecchio. */
    fun days(): List<DayTotals> = ledger.days.values.map { it.totals }.filter { it.steps > 0 }.sortedBy { it.date }
}
