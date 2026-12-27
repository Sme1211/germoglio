package com.sme1211.germoglio.ui

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.Surface
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.material.Text
import com.sme1211.germoglio.core.Bees
import com.sme1211.germoglio.core.Breath
import com.sme1211.germoglio.core.Cue
import com.sme1211.germoglio.core.Dew
import com.sme1211.germoglio.core.Drawing
import com.sme1211.germoglio.core.Rope
import com.sme1211.germoglio.core.Round
import com.sme1211.germoglio.core.WristGame
import kotlinx.coroutines.delay
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

/** Come è andata: [counted] se è servita a crescere, [record] se è il punteggio più alto. */
data class Outcome(val counted: Boolean, val record: Boolean, val says: String)

private val Petalo = Color(0xFFFF8FA3)
private val Prugna = Color(0xFF5B4B7A)
private val Calabrone = Color(0xFFFF7A4D)
private val Notte = Color(0xFF23262E)
private val Foglione = Color(0xFF3F8558)
private val Nervatura = Color(0xFF5BA873)

// ---------- partita ----------
@Composable
fun MatchScreen(game: WristGame, name: String, stage: Int, best: Int, art: (sad: Boolean) -> Drawing?, onEnd: (Int) -> Outcome, onLeave: () -> Unit) {
    var round by remember { mutableStateOf(game.start(Random)) }
    var playing by remember { mutableStateOf(false) }
    var result by remember { mutableStateOf<Outcome?>(null) }
    val tick = remember { mutableLongStateOf(0L) }
    val view = LocalView.current
    val context = LocalContext.current
    val buzz = remember { Buzz(context) }

    DisposableEffect(playing) {
        view.keepScreenOn = playing
        onDispose { view.keepScreenOn = false }
    }
    if (game.tilts && playing) Tilt { x, y -> round.tilt(x, y) }
    LaunchedEffect(playing) {
        if (!playing) return@LaunchedEffect
        var last = 0L
        while (!round.over) {
            withFrameNanos { now ->
                // Dopo una pausa (schermo spento, notifica) si riparte da dove si era.
                val dt = if (last == 0L) 0f else ((now - last) / 1e9f).coerceIn(0f, 0.05f)
                last = now
                round.step(dt)
            }
            generateSequence { round.nextCue() }.forEach(buzz::play)
            tick.longValue++
        }
        val outcome = if (round.score > 0) onEnd(round.score) else Outcome(false, false, "")
        delay(700)
        result = outcome
        playing = false
    }

    val done = result
    when {
        playing -> Field(round, { tick.longValue }, stage, art)
        done != null -> ResultScreen(game, name, round.score, done, onAgain = { round = game.start(Random); result = null; playing = true }, onLeave = onLeave)
        else -> IntroScreen(game, best) { playing = true }
    }
}

@Composable
fun IntroScreen(game: WristGame, best: Int, onGo: () -> Unit) = Column(
    Modifier.fillMaxSize().background(Gm.Nero).padding(horizontal = 26.dp),
    verticalArrangement = Arrangement.Center,
    horizontalAlignment = Alignment.CenterHorizontally,
) {
    Text(game.name, color = Gm.Linfa, fontSize = 20.sp, fontFamily = Titoli, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
    Spacer(Modifier.height(4.dp))
    Text(game.rule, color = Gm.Linfa, fontSize = 15.sp, textAlign = TextAlign.Center)
    if (best > 0) Text("Record: ${game.score(best)}", color = Gm.Sole, fontSize = 14.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 4.dp))
    Spacer(Modifier.height(10.dp))
    Pill("Via", 96, main = true, onClick = onGo)
}

@Composable
fun ResultScreen(game: WristGame, name: String, score: Int, r: Outcome, onAgain: () -> Unit, onLeave: () -> Unit) = Column(
    Modifier.fillMaxSize().background(Gm.Nero).padding(horizontal = 22.dp),
    verticalArrangement = Arrangement.Center,
    horizontalAlignment = Alignment.CenterHorizontally,
) {
    // Chi stava ancora toccando lo schermo non deve ripartire per sbaglio.
    var ready by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { delay(600); ready = true }
    if (r.record) Text("Nuovo record", color = Gm.Sole, fontSize = 15.sp, fontWeight = FontWeight.Bold)
    Text(game.score(score), color = Gm.Linfa, fontSize = 22.sp, fontFamily = Titoli, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
    Text(if (score > 0) "$name: \"${r.says}\"" else "Capita. La prossima va meglio.", color = Gm.Linfa, fontSize = 15.sp, textAlign = TextAlign.Center, maxLines = 3)
    if (r.counted) Text("È servita a crescere", color = Gm.Foglia, fontSize = 14.sp, textAlign = TextAlign.Center)
    Spacer(Modifier.height(10.dp))
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Pill("Ancora", 80, main = true, enabled = ready, onClick = onAgain)
        Pill("Giochi", 76, main = false, enabled = ready, onClick = onLeave)
    }
}

@Composable
private fun Pill(text: String, width: Int, main: Boolean, enabled: Boolean = true, onClick: () -> Unit) = Box(
    Modifier.size(width.dp, 44.dp).clip(RoundedCornerShape(22.dp)).background(if (main) Gm.Foglia else Gm.Prato).clickable(enabled = enabled, role = Role.Button, onClick = onClick),
    Alignment.Center,
) { Text(text, color = if (main) Gm.Muschio else Gm.Linfa, fontSize = 16.sp, fontWeight = FontWeight.Bold) }

/** Il campo di gioco. [tick] cambia a ogni passo: chi lo legge si ridisegna. */
@Composable
fun Field(round: Round, tick: () -> Long, stage: Int, art: (sad: Boolean) -> Drawing?) {
    val view = LocalView.current
    val focus = remember { FocusRequester() }
    LaunchedEffect(round) { focus.requestFocus() }
    val label by remember(round) { derivedStateOf { tick(); label(round) } }
    val sad by remember(round) { derivedStateOf { tick(); round.pouting } }
    BoxWithConstraints(
        Modifier.fillMaxSize().background(Gm.Nero)
            .onRotaryScrollEvent { round.turn(it.verticalScrollPixels / 130f); true }
            .focusRequester(focus).focusable()
            .pointerInput(round) {
                val r = minOf(size.width, size.height) / 2f
                awaitPointerEventScope {
                    while (true) {
                        val event = awaitPointerEvent()
                        val c = event.changes.first()
                        val x = (c.position.x - size.width / 2f) / r
                        val y = (c.position.y - size.height / 2f) / r
                        if (c.pressed && !c.previousPressed) {
                            // Durante la partita trascinare è un gesto di gioco, non "indietro".
                            view.parent?.requestDisallowInterceptTouchEvent(true)
                            round.press(x, y)
                        } else if (c.pressed) round.drag(x, y) else round.release()
                        event.changes.forEach { it.consume() }
                    }
                }
            },
        Alignment.Center,
    ) {
        val unit = minOf(maxWidth, maxHeight) / 2
        Canvas(Modifier.fillMaxSize()) { tick(); behind(round) }
        val side = unit * figure(round)
        art(sad)?.let { drawing ->
            GermoglioArt(
                drawing,
                Modifier.size(side).graphicsLayer {
                    tick()
                    val u = unit.toPx()
                    when (round) {
                        is Dew -> { translationX = round.x * u; translationY = round.y * u; rotationZ = round.vx * 14 }
                        is Rope -> translationY = (0.16f - 0.34f * round.height) * u
                        is Breath -> { scaleX = 0.72f + 0.3f * round.size; scaleY = scaleX }
                        else -> Unit
                    }
                },
                alive = false, zoom = zoomFor(stage),
            )
        }
        Canvas(Modifier.fillMaxSize()) { tick(); front(round) }
        Text(
            label, color = Gm.Linfa, fontSize = if (round is Breath) 16.sp else 20.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center,
            modifier = Modifier.align(if (round is Breath) Alignment.BottomCenter else Alignment.TopCenter).padding(top = 12.dp, bottom = 20.dp).width(130.dp),
        )
    }
}

private fun label(round: Round): String = when (round) {
    is Breath -> if (round.inhaling) "Inspira, tieni" else "Espira, lascia"
    else -> round.score.toString()
}

/** Lato del disegno del Germoglio, in raggi dello schermo. */
private fun figure(round: Round): Float = when (round) {
    is Dew -> 0.44f
    is Bees -> 0.62f
    is Rope -> 0.95f
    else -> 0.8f
}

// ---------- disegni ----------
private fun DrawScope.at(x: Float, y: Float) = Offset(center.x + x * size.minDimension / 2, center.y + y * size.minDimension / 2)
private fun DrawScope.len(v: Float) = v * size.minDimension / 2
private fun DrawScope.disc(c: Color, r: Float, x: Float = 0f, y: Float = 0f, alpha: Float = 1f) = drawCircle(c, len(r), at(x, y), alpha)
private fun DrawScope.arc(c: Color, r: Float, from: Float, sweep: Float, width: Float) =
    drawArc(c, from, sweep, false, at(-r, -r), Size(len(r * 2), len(r * 2)), style = Stroke(len(width), cap = StrokeCap.Round))
private fun degrees(radians: Float) = radians * 180 / PI.toFloat()

private fun DrawScope.behind(round: Round) {
    when (round) {
        is Dew -> {
            disc(Foglione, 0.93f)
            for (i in 0 until 8) {
                val a = i * PI.toFloat() / 4 + 0.2f
                drawLine(Nervatura, at(0f, 0f), at(cos(a) * 0.86f, sin(a) * 0.86f), len(0.025f), StrokeCap.Round)
            }
            for (d in round.drops) {
                val seen = minOf(1f, d.age * 4, (d.life - d.age) * 1.5f).coerceAtLeast(0f)
                disc(if (d.gold) Gm.Sole else Gm.Acqua, 0.085f * seen, d.x, d.y)
                disc(Color.White, 0.024f * seen, d.x - 0.028f, d.y - 0.03f)
            }
            disc(Gm.Acqua, 0.235f, round.x, round.y, 0.55f)
        }
        is Bees -> {
            disc(Gm.Muschio, 1f)
            for (i in 0 until 9) {
                val a = i * 2 * PI.toFloat() / 9 + round.face
                disc(Petalo, 0.15f, cos(a) * 0.33f, sin(a) * 0.33f)
            }
            disc(Prugna, 0.33f)
            arc(Gm.Sole, 0.45f, degrees(round.face - Bees.OPEN * 0.85f), degrees(Bees.OPEN * 1.7f), 0.1f)
        }
        is Rope -> {
            disc(Color(0xFF2B5B6B), 1f)
            drawOval(Foglione, at(-1.2f, 0.52f), Size(len(2.4f), len(1.2f)))
            drawOval(Color(0xFF2F6B48), at(-0.26f, 0.55f), Size(len(0.52f), len(0.1f)))
            if (round.phase < 0.5f) rope(round)
        }
        is Breath -> {
            disc(Color(0xFF12303A), 1f)
            val r = 0.32f + 0.22f * round.size
            disc(Color(0xFF8FF0CB), r * 1.24f, alpha = 0.1f)
            disc(Color(0xFF8FF0CB), r * 1.1f, alpha = 0.16f)
            disc(if (round.pressed) Color(0xFF5FC7A8) else Color(0xFF3F8F82), r)
        }
    }
}

private fun DrawScope.front(round: Round) {
    when (round) {
        is Dew -> disc(Color.White, 0.035f, round.x - 0.12f, round.y - 0.12f, 0.8f)
        is Bees -> for (b in round.bees) insect(b)
        is Rope -> if (round.phase >= 0.5f) rope(round)
        is Breath -> for (i in 0 until Breath.CYCLES) disc(if (i < round.done) Gm.Sole else Color(0xFF28505A), 0.03f, (i - 3) * 0.1f, -0.88f)
    }
    round.timeLeft?.let { arc(Gm.Sole, 0.965f, -90f, 360f * it, 0.035f) }
    round.hearts?.let { left -> for (i in 0 until Round.HEARTS) heart((i - 1) * 0.17f, -0.62f, i < left) }
}

private fun DrawScope.rope(round: Rope) {
    val low = 0.62f
    val high = -0.72f
    val middle = (low + high) / 2 + (low - high) / 2 * cos(round.phase * 2 * PI.toFloat())
    val hand = 0.08f
    // Il punto di controllo sta oltre, così la metà della curva passa proprio per "middle".
    val control = (middle * 8 - hand * 2) / 6
    val path = Path().apply {
        moveTo(at(-0.86f, hand).x, at(0f, hand).y)
        cubicTo(at(-0.7f, 0f).x, at(0f, control).y, at(0.7f, 0f).x, at(0f, control).y, at(0.86f, 0f).x, at(0f, hand).y)
    }
    drawPath(path, Gm.Sole, style = Stroke(len(0.04f), cap = StrokeCap.Round))
    disc(Petalo, 0.055f, -0.86f, hand)
    disc(Petalo, 0.055f, 0.86f, hand)
}

private fun DrawScope.insect(b: Bees.Bee) {
    val x = cos(b.angle) * b.distance
    val y = sin(b.angle) * b.distance
    val wing = 0.07f + 0.02f * sin(b.age * 60)
    // Il muso guarda il fiore.
    rotate(degrees(b.angle) + 180, at(x, y)) {
        for (s in listOf(-1, 1)) disc(Color(0xFFE8F4F8), wing, x - 0.01f, y + s * 0.08f, 0.8f)
        if (b.hornet) {
            val w = 0.15f
            val body = Path().apply {
                moveTo(at(x + w, 0f).x, at(0f, y).y)
                lineTo(at(x - w * 0.5f, 0f).x, at(0f, y - w * 0.62f).y)
                lineTo(at(x - w * 1.35f, 0f).x, at(0f, y).y)
                lineTo(at(x - w * 0.5f, 0f).x, at(0f, y + w * 0.62f).y)
                close()
            }
            drawPath(body, Calabrone)
        } else drawOval(Gm.Sole, at(x - 0.12f, y - 0.08f), Size(len(0.24f), len(0.16f)))
        for (i in 0..1) drawLine(Notte, at(x - 0.06f + i * 0.07f, y - 0.06f), at(x - 0.06f + i * 0.07f, y + 0.06f), len(0.03f))
    }
}

private fun DrawScope.heart(x: Float, y: Float, full: Boolean) {
    val r = len(0.065f)
    val o = at(x, y)
    val p = Path().apply {
        moveTo(o.x, o.y + r)
        cubicTo(o.x - r * 1.7f, o.y, o.x - r * 0.9f, o.y - r * 1.2f, o.x, o.y - r * 0.4f)
        cubicTo(o.x + r * 0.9f, o.y - r * 1.2f, o.x + r * 1.7f, o.y, o.x, o.y + r)
        close()
    }
    if (full) drawPath(p, Petalo) else drawPath(p, Gm.Nebbia, style = Stroke(len(0.015f)))
}

// ---------- polso ----------
private class Buzz(context: Context) {
    private val motor: Vibrator? = context.getSystemService(Vibrator::class.java)
    fun play(cue: Cue) {
        val effect = when (cue) {
            Cue.GOOD -> VibrationEffect.createOneShot(18, VibrationEffect.DEFAULT_AMPLITUDE)
            Cue.GREAT -> VibrationEffect.createWaveform(longArrayOf(0, 18, 60, 30), -1)
            Cue.HURT -> VibrationEffect.createOneShot(110, VibrationEffect.DEFAULT_AMPLITUDE)
            Cue.INHALE -> VibrationEffect.createWaveform(longArrayOf(0, 60, 110, 60), -1)
            Cue.EXHALE -> VibrationEffect.createOneShot(60, VibrationEffect.DEFAULT_AMPLITUDE)
        }
        motor?.vibrate(effect)
    }
}

/** Quanto è inclinato il polso rispetto a come era appena partiti: ognuno tiene il braccio a modo suo. */
@Composable
private fun Tilt(onTilt: (Float, Float) -> Unit) {
    val context = LocalContext.current
    val view = LocalView.current
    val send by rememberUpdatedState(onTilt)
    DisposableEffect(Unit) {
        val sensors = context.getSystemService(SensorManager::class.java)
        val meter = sensors?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        val listener = object : SensorEventListener {
            private var seen = 0
            private var restX = 0f
            private var restY = 0f
            private var x = 0f
            private var y = 0f
            override fun onSensorChanged(e: SensorEvent) {
                // Portato sull'altro polso, lo schermo può essere capovolto rispetto al sensore.
                val side = if (view.display?.rotation == Surface.ROTATION_180) -1 else 1
                val ax = -e.values[0] * side
                val ay = e.values[1] * side
                if (seen < REST) {
                    restX += ax / REST
                    restY += ay / REST
                    seen++
                    return
                }
                x += (ax - restX - x) * 0.3f
                y += (ay - restY - y) * 0.3f
                send((x / FULL).coerceIn(-1f, 1f), (y / FULL).coerceIn(-1f, 1f))
            }
            override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
        }
        if (meter != null) sensors.registerListener(listener, meter, SensorManager.SENSOR_DELAY_GAME)
        onDispose { sensors?.unregisterListener(listener) }
    }
}
private const val REST = 8
/** Accelerazione (m/s2) che vale "tutto inclinato": circa 20 gradi. */
private const val FULL = 3.4f
