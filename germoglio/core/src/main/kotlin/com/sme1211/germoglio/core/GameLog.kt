package com.sme1211.germoglio.core

import kotlinx.serialization.Serializable
import java.time.Instant
import java.time.ZoneId

const val GAMES_A_DAY = 3

/** Una partita finita, nella forma che il server si aspetta in /api/ritorno. */
@Serializable
data class Played(val n: Long, val id: String, val gioco: String, val punti: Int, val at: Long, val k: String = "gioco")

@Serializable
data class ReturnBody(val azioni: List<Played>, val senzaCopia: Boolean = true)

@Serializable
data class ReturnReply(val ricevute: Long = 0)

/**
 * Le partite fatte al polso e non ancora arrivate a casa. Sono numerate e il numero non torna mai indietro:
 * il server riconosce quelle già viste, quindi rimandarle non raddoppia niente.
 */
@Serializable
data class GameLog(val next: Long = 1, val waiting: List<Played> = emptyList()) {
    fun add(creature: String, game: String, points: Int, at: Long): GameLog =
        GameLog(next + 1, (waiting + Played(next, creature, game, points, at)).takeLast(KEEP))

    fun received(upTo: Long): GameLog = copy(waiting = waiting.filter { it.n > upTo })

    /** Quante partite oggi fanno ancora crescere il compagno. [serverLeft] vale solo se è di oggi. */
    fun left(creature: String, serverLeft: Int?, today: String, zone: ZoneId = ZoneId.systemDefault()): Int {
        val mine = waiting.count { it.id == creature && Instant.ofEpochMilli(it.at).atZone(zone).toLocalDate().toString() == today }
        return ((serverLeft ?: GAMES_A_DAY) - mine).coerceAtLeast(0)
    }

    /** Il record da battere: quello di casa o uno fatto qui e non ancora consegnato. */
    fun best(game: String, home: Map<String, Best>): Int =
        maxOf(home[game]?.points ?: 0, waiting.filter { it.gioco == game }.maxOfOrNull { it.punti } ?: 0)

    companion object {
        const val KEEP = 300
        /** Quante mandarne insieme. */
        const val BATCH = 100
    }
}
