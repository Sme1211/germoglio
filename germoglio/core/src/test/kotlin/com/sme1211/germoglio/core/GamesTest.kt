package com.sme1211.germoglio.core

import java.time.ZoneOffset
import kotlin.math.PI
import kotlin.math.hypot
import kotlin.random.Random
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** Giocatori automatici: uno bravo e uno fermo. Se quello bravo non ce la fa, il gioco è ingiusto. */
class GamesTest {
    private val dt = 1 / 60f
    private fun <R : Round> R.play(seconds: Float, move: (R) -> Unit): R {
        while (!over && time < seconds) {
            move(this)
            step(dt)
        }
        return this
    }

    @Test
    fun `rugiada si gioca con il polso e con il dito`() {
        for (seed in 1..20) {
            val toNearest = { d: Dew -> d.drops.minByOrNull { hypot(it.x - d.x, it.y - d.y) } }
            val finger = Dew(Random(seed)).play(60f) { d -> toNearest(d)?.let { d.drag(it.x, it.y) } }
            val wrist = Dew(Random(seed)).play(60f) { d -> toNearest(d)?.let { d.tilt((it.x - d.x) * 2, (it.y - d.y) * 2) } }
            val still = Dew(Random(seed)).play(60f) {}
            assertTrue(finger.over && finger.time < Dew.SECONDS + 0.1f)
            assertTrue(finger.score >= 25, "dito $seed: ${finger.score}")
            assertTrue(wrist.score >= 25, "polso $seed: ${wrist.score}")
            assertTrue(still.score <= 6, "fermo $seed: ${still.score}")
        }
    }

    @Test
    fun `la goccia non esce mai dalla foglia`() {
        val d = Dew(Random(3))
        d.play(60f) {
            it.tilt(if (it.time.toInt() % 3 == 0) 1f else -1f, 0.7f)
            assertTrue(hypot(it.x, it.y) <= Dew.EDGE + 0.001f)
        }
    }

    @Test
    fun `apine lascia sempre il tempo di girare il fiore`() {
        for (seed in 1..20) {
            // Va verso la prossima ape; se arriva un calabrone gira le spalle.
            val good = Bees(Random(seed)).play(120f) { g ->
                g.bees.minByOrNull { it.left }?.let { b ->
                    val a = if (b.hornet) b.angle + PI.toFloat() else b.angle
                    g.drag(kotlin.math.cos(a), kotlin.math.sin(a))
                }
            }
            assertEquals(Round.HEARTS, good.hearts, "seme $seed, ${good.score} api")
            assertTrue(good.score > 80, "seme $seed: ${good.score}")
            val still = Bees(Random(seed)).play(120f) {}
            assertTrue(still.over && still.score < 25, "fermo $seed: ${still.score}")
        }
        assertEquals(0.2f, Bees.angleBetween(0.1f, 2 * PI.toFloat() - 0.1f), 0.001f)
    }

    @Test
    fun `salta la corda si puo fare anche alla velocita massima`() {
        val good = Rope(Random(1)).play(120f) { if (it.untilPass < Rope.JUMP / 2) it.press(0f, 0f) }
        assertEquals(Round.HEARTS, good.hearts)
        assertTrue(good.score > 120, "${good.score}")
        val still = Rope(Random(1)).play(60f) {}
        assertTrue(still.over && still.score == 0)
        // Toccare a caso senza guardare non basta.
        val mash = Rope(Random(1)).play(120f) { it.press(0f, 0f) }
        assertTrue(mash.score < good.score)
    }

    @Test
    fun `respiro premia chi segue il ritmo`() {
        val cues = mutableListOf<Cue>()
        val good = Breath(Random(1)).play(90f) {
            if (it.time % Breath.LENGTH < Breath.IN) it.press(0f, 0f) else it.release()
            generateSequence { it.nextCue() }.forEach(cues::add)
        }
        assertTrue(good.over && good.time in 69f..71f)
        assertEquals(Breath.CYCLES, good.score)
        assertEquals(List(7) { listOf(Cue.INHALE, Cue.EXHALE) }.flatten(), cues)
        assertEquals(0, Breath(Random(1)).play(90f) { it.press(0f, 0f) }.score)
    }

    @Test
    fun `le partite aspettano la rete e non si perdono`() {
        val noon = 1_782_043_200_000 // 21 giugno 2026, 12:00 UTC
        var log = GameLog().add("ab", "corda", 12, noon).add("ab", "corda", 9, noon).add("cd", "apine", 4, noon)
        assertEquals(listOf(1L, 2L, 3L), log.waiting.map { it.n })
        assertEquals(1, log.left("ab", 3, "2026-06-21", ZoneOffset.UTC))
        assertEquals(3, log.left("ab", null, "2026-06-22", ZoneOffset.UTC))
        assertEquals(0, log.left("ab", 1, "2026-06-21", ZoneOffset.UTC))
        assertEquals(12, log.best("corda", emptyMap()))
        assertEquals(30, log.best("corda", mapOf("corda" to Best(30))))
        log = log.received(2)
        assertEquals("cd", log.waiting.single().id)
        assertEquals(4L, log.received(3).add("ab", "corda", 1, noon).waiting.single().n, "il numero non torna indietro")
        val body = GermoglioJson.encodeToString(ReturnBody.serializer(), ReturnBody(log.waiting))
        assertEquals("""{"azioni":[{"n":3,"id":"cd","gioco":"apine","punti":4,"at":$noon,"k":"gioco"}],"senzaCopia":true}""", body)
        for (i in 1..400) log = log.add("ab", "corda", i, noon)
        assertEquals(GameLog.KEEP, log.waiting.size)
    }

    @Test
    fun `i punteggi hanno il singolare`() {
        assertEquals("1 ape", WRIST_GAMES.first { it.key == "apine" }.score(1))
        assertEquals("0 salti", WRIST_GAMES.first { it.key == "corda" }.score(0))
        assertNull(Rope(Random(1)).timeLeft)
    }
}
