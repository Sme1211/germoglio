package com.sme1211.germoglio.core

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin
import kotlin.random.Random

/** I giochi del polso. Nomi e chiavi sono gli stessi di giochi-server/comune/games.js. */
class WristGame(
    val key: String,
    val name: String,
    val rule: String,
    private val one: String,
    private val many: String,
    /** Usa l'inclinazione del polso. */
    val tilts: Boolean = false,
    val start: (Random) -> Round,
) {
    fun score(n: Int): String = "$n ${if (n == 1) one else many}"
}

val WRIST_GAMES = listOf(
    WristGame("rugiada", "Rugiada", "Inclina il polso, o tieni il dito, e raccogli le gocce", "goccia", "gocce", tilts = true) { Dew(it) },
    WristGame("apine", "Apine", "Gira il fiore verso le api, lontano dai calabroni", "ape", "api") { Bees(it) },
    WristGame("corda", "Salta la corda", "Tocca quando la corda arriva ai piedi", "salto", "salti") { Rope(it) },
    WristGame("respiro", "Respiro", "Tieni premuto mentre inspiri, lascia mentre espiri", "respiro", "respiri") { Breath(it) },
)

/** Cosa deve sentire il polso. */
enum class Cue { GOOD, GREAT, HURT, INHALE, EXHALE }

/**
 * Una partita. Lo schermo è un cerchio di raggio 1 con il centro in 0,0 e la y verso il basso, come i pixel.
 * Non sa niente di Android: così si prova anche senza orologio.
 */
abstract class Round(protected val random: Random) {
    var score = 0
        protected set
    var hearts: Int? = null
        protected set
    /** Tempo rimasto, da 1 a 0; null se il gioco non è a tempo. */
    open val timeLeft: Float? = null
    var over = false
        protected set
    var time = 0f
        private set
    private var hurtAt = -10f
    private val cues = ArrayDeque<Cue>()

    /** Appena sbagliato: il Germoglio fa il broncio per un attimo. */
    val pouting: Boolean get() = time - hurtAt < 0.9f

    fun step(dt: Float) {
        if (over) return
        time += dt
        update(dt)
    }
    fun nextCue(): Cue? = cues.removeFirstOrNull()

    protected abstract fun update(dt: Float)
    open fun press(x: Float, y: Float) {}
    open fun drag(x: Float, y: Float) {}
    open fun release() {}
    /** Inclinazione del polso da -1 a 1 rispetto a quando si è partiti. */
    open fun tilt(x: Float, y: Float) {}
    /** Giro del bordo, in radianti. */
    open fun turn(angle: Float) {}

    protected fun cue(c: Cue) = cues.addLast(c)
    protected fun gain(points: Int) {
        score += points
        cue(if (points > 1) Cue.GREAT else Cue.GOOD)
    }
    protected fun hurt() {
        hurtAt = time
        cue(Cue.HURT)
        val left = (hearts ?: return) - 1
        hearts = left
        if (left <= 0) over = true
    }
    protected fun between(a: Float, b: Float) = a + random.nextFloat() * (b - a)

    companion object {
        const val HEARTS = 3
    }
}

/** Il Germoglio rotola dentro una goccia, sopra una foglia, e raccoglie la rugiada. */
class Dew(random: Random) : Round(random) {
    class Drop(val x: Float, val y: Float, val gold: Boolean, val life: Float) {
        var age = 0f
            internal set
    }

    var x = 0f
        private set
    var y = 0f
        private set
    var vx = 0f
        private set
    var vy = 0f
        private set
    val drops = mutableListOf<Drop>()
    private var tiltX = 0f
    private var tiltY = 0f
    private var finger: Pair<Float, Float>? = null
    override val timeLeft: Float get() = (1 - time / SECONDS).coerceAtLeast(0f)

    override fun update(dt: Float) {
        val pull = finger?.let { (fx, fy) -> (fx - x) * 3 to (fy - y) * 3 } ?: (tiltX to tiltY)
        val strength = maxOf(1f, hypot(pull.first, pull.second))
        vx += (pull.first / strength * 3f - vx * 1.5f) * dt
        vy += (pull.second / strength * 3f - vy * 1.5f) * dt
        x += vx * dt
        y += vy * dt
        val far = hypot(x, y)
        if (far > EDGE) { // Il bordo della foglia è rialzato: si rimbalza e basta.
            val nx = x / far
            val ny = y / far
            val out = vx * nx + vy * ny
            x = nx * EDGE
            y = ny * EDGE
            if (out > 0) {
                vx -= 1.5f * out * nx
                vy -= 1.5f * out * ny
            }
        }
        drops.forEach { it.age += dt }
        drops.removeAll { it.age > it.life }
        val taken = drops.filter { hypot(it.x - x, it.y - y) < REACH }
        drops.removeAll(taken)
        taken.forEach { gain(if (it.gold) 3 else 1) }
        while (drops.size < 3) spawn()
        if (time >= SECONDS) over = true
    }

    private fun spawn() {
        val gold = random.nextFloat() < 0.14f
        var px: Float
        var py: Float
        do {
            val a = between(0f, 2 * PI.toFloat())
            val r = between(0.05f, 0.7f)
            px = cos(a) * r
            py = sin(a) * r
        } while (hypot(px - x, py - y) < 0.42f || drops.any { hypot(px - it.x, py - it.y) < 0.25f })
        drops += Drop(px, py, gold, (if (gold) 3.2f else 6.5f) - 2f * time / SECONDS + between(0f, 1f))
    }

    override fun press(x: Float, y: Float) { finger = x to y }
    override fun drag(x: Float, y: Float) { finger = x to y }
    override fun release() { finger = null }
    override fun tilt(x: Float, y: Float) { tiltX = x; tiltY = y }

    companion object {
        const val SECONDS = 45f
        /** Fin dove arriva il centro della goccia. */
        const val EDGE = 0.7f
        const val REACH = 0.24f
    }
}

/** Le api arrivano dal bordo: il calice del fiore va girato verso di loro, e via dai calabroni. */
class Bees(random: Random) : Round(random) {
    class Bee(val angle: Float, val hornet: Boolean, val travel: Float) {
        var age = 0f
            internal set
        /** Distanza dal centro: parte appena fuori dallo schermo e arriva al fiore. */
        val distance: Float get() = 1.12f - (1.12f - ARRIVAL) * (age / travel).coerceAtMost(1f)
        val left: Float get() = travel - age
    }

    /** Dove guarda il calice, in radianti: 0 a destra, poi in senso orario. */
    var face = -PI.toFloat() / 2
        private set
    private var aim = face
    val bees = mutableListOf<Bee>()
    private var next = 0.4f
    private var lastArrival = 0f

    init { hearts = HEARTS }

    override fun update(dt: Float) {
        val gap = angleBetween(aim, face)
        face += gap.coerceIn(-SPIN * dt, SPIN * dt)
        next -= dt
        if (next <= 0) spawn()
        bees.forEach { it.age += dt }
        val here = bees.filter { it.left <= 0 }
        bees.removeAll(here)
        for (b in here) {
            val caught = abs(angleBetween(b.angle, face)) < OPEN
            if (caught && !b.hornet) gain(1) else if (caught || !b.hornet) hurt()
            if (over) return
        }
    }

    private fun spawn() {
        val pause = maxOf(0.62f, 1.5f - score * 0.022f)
        next = pause * between(0.85f, 1.15f)
        // Mai due arrivi insieme: resta sempre il tempo di girare il fiore.
        val travel = maxOf(maxOf(1.4f, 2.8f - score * 0.03f), lastArrival + 0.55f - time)
        lastArrival = time + travel
        bees += Bee(between(0f, 2 * PI.toFloat()), score >= 5 && random.nextFloat() < 0.2f, travel)
    }

    override fun press(x: Float, y: Float) = drag(x, y)
    override fun drag(x: Float, y: Float) { if (hypot(x, y) > 0.15f) aim = atan2(y, x) }
    override fun turn(angle: Float) { aim += angle }

    companion object {
        const val ARRIVAL = 0.5f
        /** Metà apertura del calice. */
        const val OPEN = 0.6f
        const val SPIN = 11f
        /** Quanto girare per andare da [from] a [to] dalla parte più corta. */
        fun angleBetween(to: Float, from: Float): Float = atan2(sin(to - from), cos(to - from))
    }
}

/** La corda gira sempre più veloce: si salta quando passa sotto i piedi. */
class Rope(random: Random) : Round(random) {
    /** Giro della corda: 0 sotto i piedi, 0,5 sopra la testa, 1 di nuovo sotto. */
    var phase = 0f
        private set
    private var air = -1f
    private var pause = 0.6f
    /** Altezza del salto, da 0 a 1. */
    val height: Float get() = if (air < 0) 0f else (air / JUMP).let { 4 * it * (1 - it) }
    val period: Float get() = maxOf(0.6f, 1.35f - score * 0.016f)
    /** Secondi che mancano al prossimo passaggio. */
    val untilPass: Float get() = pause + (1 - phase) * period

    init { hearts = HEARTS }

    override fun update(dt: Float) {
        if (air >= 0) {
            air += dt
            if (air >= JUMP) air = -1f
        }
        if (pause > 0) {
            pause -= dt
            if (pause < 0) pause = 0f
            return
        }
        phase += dt / period
        if (phase < 1) return
        phase -= 1
        if (height > 0.2f) gain(1) else {
            hurt()
            phase = 0f
            pause = 0.9f
        }
    }

    override fun press(x: Float, y: Float) { if (air < 0) air = 0f }

    companion object {
        const val JUMP = 0.44f
    }
}

/** Sette respiri lenti: quattro secondi dentro, sei fuori. La vibrazione guida anche a occhi chiusi. */
class Breath(random: Random) : Round(random) {
    private var held = false
    private var good = 0f
    private var total = 0f
    private var cycle = -1
    var inhaling = true
        private set
    val done: Int get() = cycle.coerceAtLeast(0)
    val pressed: Boolean get() = held
    /** Quanto è pieno il respiro, da 0 a 1. */
    val size: Float get() {
        val c = time % LENGTH
        return if (c < IN) 0.5f - cos(c / IN * PI.toFloat()) / 2 else 0.5f + cos((c - IN) / OUT * PI.toFloat()) / 2
    }

    override fun update(dt: Float) {
        val now = (time / LENGTH).toInt()
        if (now != cycle) {
            if (cycle >= 0 && good / total > 0.62f) score++
            good = 0f
            total = 0f
            cycle = now
            if (now >= CYCLES) {
                over = true
                return
            }
            cue(Cue.INHALE)
            inhaling = true
        }
        val inward = time % LENGTH < IN
        if (inhaling && !inward) cue(Cue.EXHALE)
        inhaling = inward
        total += dt
        if (held == inward) good += dt
    }

    override fun press(x: Float, y: Float) { held = true }
    override fun release() { held = false }

    companion object {
        const val IN = 4f
        const val OUT = 6f
        const val LENGTH = IN + OUT
        const val CYCLES = 7
    }
}
