package com.sme1211.germoglio.core

import kotlinx.serialization.Serializable

/** Totali di un giorno, nella forma che il server si aspetta in /api/passi. */
@Serializable
data class DayTotals(
    val date: String,
    val steps: Int = 0,
    val floors: Int = 0,
    val nightSteps: Int = 0,
    val walkMinutes: Int = 0,
    val acqua: Int = 0,
    val carezza: Int = 0,
    val sleepMinutes: Int = 0,
)

@Serializable
data class DaysBody(val giorni: List<DayTotals>)

@Serializable
data class DayRecord(
    val totals: DayTotals,
    val walkSeconds: Int = 0,
    /** Passi già fatti quando è iniziata la sera (ore 21). */
    val eveningBase: Int = 0,
)

/**
 * Il registro sul polso. Tiene i totali di ogni giorno: funziona senza rete e, siccome manda
 * totali e non aggiunte, ripetere un invio non raddoppia niente.
 */
@Serializable
data class Ledger(
    val days: Map<String, DayRecord> = emptyMap(),
    /** Ultimi totali accettati dal server, per sapere cosa manca ancora. */
    val sent: Map<String, DayTotals> = emptyMap(),
    /** Da quando dormi (millisecondi), se l'orologio dice che stai dormendo. */
    val asleepSince: Long? = null,
) {
    fun day(date: String): DayTotals = days[date]?.totals ?: DayTotals(date)

    private fun edit(date: String, change: (DayRecord) -> DayRecord): Ledger {
        val updated = days + (date to change(days[date] ?: DayRecord(DayTotals(date))))
        val keep = updated.keys.sorted().takeLast(KEEP_DAYS).toSet()
        return copy(days = updated.filterKeys { it in keep }, sent = sent.filterKeys { it in keep })
    }

    /**
     * Totale dei passi del giorno letto dall'orologio, che riparte da zero a mezzanotte.
     * [exact]: chi legge sa già che i passi nuovi sono di quest'ora, anche alla prima lettura della sera.
     */
    fun steps(date: String, hour: Int, total: Int, exact: Boolean = false): Ledger = edit(date) { r ->
        val steps = total.coerceIn(r.totals.steps, MAX_STEPS)
        val first = r.totals.nightSteps == 0 && r.eveningBase == 0
        val base = when {
            hour < EVENING_HOUR -> steps
            first && r.totals.steps == 0 && !exact -> steps // prima lettura già di sera: non sappiamo quando li hai fatti
            else -> r.eveningBase
        }
        val night = if (hour < EVENING_HOUR) r.totals.nightSteps else (steps - base).coerceAtLeast(r.totals.nightSteps)
        r.copy(eveningBase = base, totals = r.totals.copy(steps = steps, nightSteps = night))
    }

    fun floors(date: String, total: Double): Ledger = edit(date) { r ->
        r.copy(totals = r.totals.copy(floors = total.toInt().coerceIn(r.totals.floors, MAX_FLOORS)))
    }

    /**
     * Un tratto di passi con la sua durata. Con ritmo da passeggiata vale tutto il tempo; se
     * l'orologio unisce un'ora intera con pochi passi, si stima il tempo a 100 passi al minuto.
     */
    fun walk(date: String, steps: Long, seconds: Long): Ledger {
        if (steps < MIN_WALK_STEPS || seconds <= 0) return this
        val brisk = steps * 60 / seconds >= WALK_CADENCE
        val add = if (brisk) seconds else steps * 60 / 100
        return edit(date) { r ->
            val total = (r.walkSeconds + add).coerceAtMost(86_400).toInt()
            r.copy(walkSeconds = total, totals = r.totals.copy(walkMinutes = total / 60))
        }
    }

    fun care(date: String, water: Boolean): Ledger = edit(date) { r ->
        val t = r.totals
        r.copy(totals = if (water) t.copy(acqua = (t.acqua + 1).coerceAtMost(CARE_WATER)) else t.copy(carezza = (t.carezza + 1).coerceAtMost(CARE_PETS)))
    }

    /** L'orologio ha notato che ti sei addormentato o svegliato. Il sonno vale per il giorno del risveglio. */
    fun sleep(asleep: Boolean, at: Long, date: String): Ledger {
        val since = asleepSince
        if (asleep) return if (since == null) copy(asleepSince = at) else this
        if (since == null) return this
        val minutes = ((at - since) / 60_000).coerceIn(0, MAX_SLEEP).toInt()
        val awake = copy(asleepSince = null)
        if (minutes == 0) return awake
        return awake.edit(date) { r -> r.copy(totals = r.totals.copy(sleepMinutes = (r.totals.sleepMinutes + minutes).coerceAtMost(1440))) }
    }

    /** Giorni che il server non ha ancora visto così come sono. */
    fun unsent(): List<DayTotals> = days.values.map { it.totals }.filter { it != sent[it.date] }.sortedBy { it.date }

    fun markSent(list: List<DayTotals>): Ledger = copy(sent = sent + list.associateBy { it.date })

    /** Cure ancora utili oggi: quelle dette dal server meno quelle fatte qui e non ancora mandate. */
    fun careLeft(date: String, water: Boolean, server: Today?, serverDate: String?): Int {
        val pick = { t: DayTotals? -> (if (water) t?.acqua else t?.carezza) ?: 0 }
        val limit = if (water) CARE_WATER else CARE_PETS
        val base = if (server == null || serverDate != date) limit else if (water) server.water else server.pets
        val waiting = pick(days[date]?.totals) - pick(sent[date])
        return minOf(base - waiting, limit - pick(days[date]?.totals)).coerceAtLeast(0)
    }

    companion object {
        const val KEEP_DAYS = 13
        const val EVENING_HOUR = 21
        const val WALK_CADENCE = 60
        const val MIN_WALK_STEPS = 20
        const val MAX_STEPS = 100_000
        const val MAX_FLOORS = 500
        const val MAX_SLEEP = 960L
    }
}
