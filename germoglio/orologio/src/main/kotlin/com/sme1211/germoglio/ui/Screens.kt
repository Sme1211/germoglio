package com.sme1211.germoglio.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.foundation.lazy.items
import androidx.wear.compose.foundation.lazy.rememberScalingLazyListState
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.PositionIndicator
import androidx.wear.compose.material.Scaffold
import androidx.wear.compose.material.Text
import androidx.wear.compose.navigation.SwipeDismissableNavHost
import androidx.wear.compose.navigation.composable
import androidx.wear.compose.navigation.rememberSwipeDismissableNavController
import com.sme1211.germoglio.core.Creature
import com.sme1211.germoglio.core.DayTotals
import com.sme1211.germoglio.core.Drawing
import com.sme1211.germoglio.core.Outing
import com.sme1211.germoglio.core.Voice
import com.sme1211.germoglio.core.WRIST_GAMES
import com.sme1211.germoglio.core.WristGame
import com.sme1211.germoglio.core.isNight
import com.sme1211.germoglio.core.isPairingCode
import com.sme1211.germoglio.data.Home
import com.sme1211.germoglio.data.HomeState
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.text.NumberFormat
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

internal fun num(n: Int): String = NumberFormat.getIntegerInstance(Locale.ITALY).format(n)
private val CLOCK = DateTimeFormatter.ofPattern("HH:mm")

@Composable
fun WatchApp(
    state: HomeState,
    stepsAllowed: Boolean,
    onPair: (String) -> Unit,
    onAskSteps: () -> Unit,
    onTake: (Creature) -> Unit,
    onSeed: () -> Unit,
    onReturn: (Creature) -> Unit,
    onSync: () -> Unit,
    onPhone: () -> Unit,
) {
    var time by remember { mutableStateOf(LocalTime.now()) }
    LaunchedEffect(Unit) { while (true) { delay(5_000); time = LocalTime.now() } }
    val night = isNight(time.hour)
    val art = { c: Creature, mood: String -> state.art[c.artKey(mood, night)] ?: state.art[c.artKey(mood, false)] ?: state.art[c.artKey(c.mood, false)] }
    // Se cresce mentre giochi, la festa aspetta la fine della partita.
    var inMatch by remember { mutableStateOf(false) }
    if (!inMatch) state.grown?.let { return GrownScreen(it, state.art[it.artKey(it.mood, false)], Home::celebrated) }

    val nav = rememberSwipeDismissableNavController()
    val activity = { nav.navigate("attivita") }
    SwipeDismissableNavHost(nav, startDestination = "insieme") {
        composable("insieme") {
            val c = state.companion
            if (!state.paired) {
                WelcomeScreen(state.busy, state.error, onPhone, { nav.navigate("codice") }, activity)
            } else if (c == null) {
                ChooseScreen(state.snapshot.creatures.filter { it.inGarden }, { art(it, it.mood) }, state.busy, state.error, onTake, onSeed, onSync, activity)
            } else {
                CompanionScreen(
                    creature = c,
                    art = { mood -> art(c, mood) },
                    outing = state.outing?.takeIf { it.id == c.id },
                    day = state.ledger.day(Home.today()),
                    waterLeft = Home.careLeft(water = true),
                    night = night,
                    clock = time.format(CLOCK),
                    stepsAllowed = stepsAllowed,
                    onCare = Home::care,
                    onAskSteps = onAskSteps,
                    onMenu = { nav.navigate("menu") },
                )
            }
        }
        composable("codice") {
            // Abbinato: il codice non serve più, si torna alla prima pagina.
            LaunchedEffect(state.paired) { if (state.paired) nav.popBackStack() }
            PairScreen(state.busy, state.error, onPair)
        }
        composable("attivita") {
            val today = LocalDate.now()
            ActivityScreen((6L downTo 0L).map { state.ledger.day(today.minusDays(it).toString()) }, stepsAllowed, onAskSteps)
        }
        composable("menu") {
            MenuScreen(state, stepsAllowed, onAskSteps, onSync, { nav.navigate(it) }) { c -> onReturn(c); nav.popBackStack() }
        }
        composable("giochi") {
            state.companion?.let { c -> GamesScreen(c.name, Home.gamesLeft(c), Home::best) { nav.navigate("partita/${it.key}") } }
        }
        composable("partita/{gioco}") { entry ->
            DisposableEffect(Unit) { inMatch = true; onDispose { inMatch = false } }
            val game = WRIST_GAMES.find { it.key == entry.arguments?.getString("gioco") }
            // Chi gioca e le sue facce si fissano all'inizio: un aggiornamento a metà partita non deve cambiarli.
            val c = remember { state.companion }
            val glad = remember { c?.let { art(it, Home.HAPPY) } }
            val sad = remember { c?.let { art(it, Home.POUT) } }
            if (game != null && c != null) {
                MatchScreen(game, c.name, c.stage, Home.best(game.key), { if (it) sad else glad }, { Home.played(c, game.key, it) }) { nav.popBackStack() }
            }
        }
    }
}

// ---------- abbinamento ----------
@Composable
fun PairScreen(busy: Boolean, error: String?, onPair: (String) -> Unit) {
    var code by rememberSaveable { mutableStateOf("") }
    LaunchedEffect(error, busy) { if (error != null && !busy) code = "" }
    Column(Modifier.fillMaxSize().background(Gm.Nero), horizontalAlignment = Alignment.CenterHorizontally) {
        Spacer(Modifier.height(20.dp))
        val label = when {
            busy -> "Un attimo..."
            code.isNotEmpty() -> code.padEnd(6, '·').chunked(3).joinToString(" ")
            error != null -> error
            else -> "Codice dal giardino"
        }
        Text(
            label,
            color = if (error != null && code.isEmpty() && !busy) Gm.Sole else Gm.Linfa,
            fontSize = if (code.isEmpty() || busy) 14.sp else 20.sp,
            textAlign = TextAlign.Center,
            maxLines = 2,
            modifier = Modifier.width(140.dp).height(36.dp),
        )
        for (row in listOf("123", "456", "789", "<0")) Row(Modifier.width(if (row.length == 2) 146.dp else 156.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            for (k in row) Box(
                Modifier.padding(vertical = 2.dp).size(if (k == '<') 46.dp else 48.dp, 34.dp).clip(RoundedCornerShape(17.dp)).background(Gm.Muschio)
                    .clickable(enabled = !busy, role = Role.Button) {
                        if (k == '<') code = code.dropLast(1) else if (code.length < 6) {
                            code += k
                            if (isPairingCode(code)) onPair(code)
                        }
                    }
                    .semantics { contentDescription = if (k == '<') "Cancella" else k.toString() },
                Alignment.Center,
            ) { Text(if (k == '<') "Canc" else k.toString(), color = Gm.Linfa, fontSize = if (k == '<') 14.sp else 19.sp) }
            if (row.length == 2) Spacer(Modifier.width(46.dp))
        }
    }
}

// ---------- insieme ----------
@Composable
fun CompanionScreen(
    creature: Creature,
    art: (String) -> Drawing?,
    outing: Outing?,
    day: DayTotals,
    waterLeft: Int,
    night: Boolean,
    clock: String,
    stepsAllowed: Boolean,
    onCare: (Boolean) -> Boolean,
    onAskSteps: () -> Unit,
    onMenu: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    val haptic = LocalHapticFeedback.current
    val hop = remember { Animatable(0f) }
    var bubble by remember { mutableStateOf<String?>(null) }
    var said by remember { mutableIntStateOf(0) }
    // Un tocco cambia faccia per qualche secondo; poi torna l'umore di prima, o quello della camminata.
    var reaction by remember { mutableStateOf<String?>(null) }
    val mood = reaction ?: outing?.after(day.steps)?.mood ?: creature.mood
    LaunchedEffect(said) { if (said > 0) { delay(3400); bubble = null; reaction = null } }
    LaunchedEffect(creature.id) {
        delay(500)
        while (true) {
            if (bubble == null) { bubble = Voice.hello(outing, day.steps, night); said++ }
            delay(14_000)
        }
    }

    fun care(water: Boolean) {
        val counted = onCare(water)
        bubble = Voice.care(outing, water, counted)
        reaction = if (!counted) Home.POUT else if (water) Home.HAPPY else Home.LOVED
        said++
        haptic.performHapticFeedback(if (counted) HapticFeedbackType.LongPress else HapticFeedbackType.TextHandleMove)
        scope.launch {
            hop.snapTo(0f)
            hop.animateTo(1f, tween(220, easing = FastOutSlowInEasing))
            hop.animateTo(0f, tween(260, easing = FastOutSlowInEasing))
        }
    }

    Box(Modifier.fillMaxSize().background(Gm.Nero)) {
        Canvas(Modifier.fillMaxSize()) { ground(creature) }
        Column(Modifier.align(Alignment.TopCenter).padding(top = 13.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(clock, color = Gm.Nebbia, fontSize = 14.sp)
            Text(
                creature.name, color = Gm.Linfa, fontSize = 19.sp, fontFamily = Titoli, fontWeight = FontWeight.Bold,
                maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.width(136.dp), textAlign = TextAlign.Center,
            )
        }
        Box(
            Modifier.align(Alignment.Center).offset(y = 6.dp).size(136.dp)
                .clickable(remember { MutableInteractionSource() }, indication = null, role = Role.Button) { care(water = false) }
                .semantics { contentDescription = "Accarezza ${creature.name}" },
        ) { art(mood)?.let { GermoglioArt(it, Modifier.fillMaxSize(), zoom = zoomFor(creature.stage), hop = { hop.value }) } }
        bubble?.let {
            Text(
                it, color = Gm.Muschio, fontSize = 14.sp, textAlign = TextAlign.Center,
                modifier = Modifier.align(Alignment.TopCenter).padding(top = 34.dp).background(Gm.Linfa, RoundedCornerShape(14.dp)).padding(horizontal = 12.dp, vertical = 5.dp),
            )
        }
        RoundButton("Annaffia", Modifier.align(Alignment.BottomStart).padding(start = 27.dp, bottom = 40.dp), { care(water = true) }) { drop(if (waterLeft > 0) 1f else 0.35f) }
        RoundButton("Altro", Modifier.align(Alignment.BottomEnd).padding(end = 27.dp, bottom = 40.dp), onMenu) { dots() }
        Text(
            if (stepsAllowed) "${num(day.steps)} passi" else "Attiva i passi",
            color = if (stepsAllowed) Gm.Linfa else Gm.Sole, fontSize = 15.sp, fontWeight = FontWeight.Bold,
            modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 16.dp).clickable(enabled = !stepsAllowed, onClick = onAskSteps),
        )
    }
}

/** Prato e, sul bordo, quanto manca alla prossima fase (da adulto l'anello non serve più). */
private fun DrawScope.ground(c: Creature) {
    drawOval(Gm.Prato, topLeft = Offset(-size.width * 0.15f, size.height * 0.7f), size = Size(size.width * 1.3f, size.height * 0.7f))
    if (c.stage >= 3) return
    val w = 5.dp.toPx()
    val box = Size(size.width - w * 2, size.height - w * 2)
    val stroke = Stroke(w, cap = StrokeCap.Round)
    drawArc(Gm.Muschio, -90f, 360f, false, Offset(w, w), box, style = stroke)
    drawArc(Gm.Foglia, -90f, 360f * c.progress.coerceIn(0.01f, 1f), false, Offset(w, w), box, style = stroke)
}

@Composable
private fun RoundButton(label: String, modifier: Modifier, onClick: () -> Unit, glyph: DrawScope.() -> Unit) {
    Box(
        modifier.size(42.dp).clip(CircleShape).background(Gm.Muschio).clickable(role = Role.Button, onClick = onClick).semantics { contentDescription = label },
        Alignment.Center,
    ) { Canvas(Modifier.size(22.dp)) { glyph() } }
}

private fun DrawScope.drop(alpha: Float) {
    val (w, h) = size.width to size.height
    val p = Path().apply {
        moveTo(w / 2, 0f)
        cubicTo(w * 0.62f, h * 0.24f, w * 0.88f, h * 0.44f, w * 0.88f, h * 0.65f)
        cubicTo(w * 0.88f, h * 0.87f, w * 0.7f, h, w / 2, h)
        cubicTo(w * 0.3f, h, w * 0.12f, h * 0.87f, w * 0.12f, h * 0.65f)
        cubicTo(w * 0.12f, h * 0.44f, w * 0.38f, h * 0.24f, w / 2, 0f)
        close()
    }
    drawPath(p, Gm.Acqua, alpha)
}

private fun DrawScope.dots() {
    for (i in 0..2) drawCircle(Gm.Linfa, size.width * 0.11f, Offset(size.width * (0.18f + i * 0.32f), size.height / 2))
}

// ---------- scelta del compagno ----------
@Composable
fun ChooseScreen(
    garden: List<Creature>,
    art: (Creature) -> Drawing?,
    busy: Boolean,
    error: String?,
    onTake: (Creature) -> Unit,
    onSeed: () -> Unit,
    onSync: () -> Unit,
    onActivity: () -> Unit = {},
) = Page {
    item { Title("Chi viene con te?") }
    if (busy) item { Note("Un attimo...") } else error?.let { item { Note(it, warn = true) } }
    if (garden.isEmpty() && !busy) {
        item { Note("Nel giardino adesso non c'è nessuno.") }
    }
    items(garden) { c ->
        Chip(
            onClick = { onTake(c) },
            enabled = !busy,
            label = { Text(c.name, maxLines = 1, overflow = TextOverflow.Ellipsis) },
            secondaryLabel = { Text(c.kind, maxLines = 1) },
            icon = { art(c)?.let { GermoglioArt(it, Modifier.size(40.dp), alive = false, zoom = zoomFor(c.stage)) } },
            colors = ChipDefaults.secondaryChipColors(),
            modifier = Modifier.fillMaxWidth(),
        )
    }
    item { Line("Pianta un seme nuovo", "Nasce qui, sul polso", enabled = !busy, onClick = onSeed) }
    item { Line("Aggiorna", null, enabled = !busy, onClick = onSync) }
    item { Line("Attività", null, onClick = onActivity) }
}

// ---------- menu ----------
@Composable
fun MenuScreen(state: HomeState, stepsAllowed: Boolean, onAskSteps: () -> Unit, onSync: () -> Unit, onOpen: (String) -> Unit, onReturn: (Creature) -> Unit) = Page {
    val c = state.companion
    val day = state.ledger.day(Home.today())
    item { Title(c?.name ?: "Germoglio") }
    if (c != null) {
        item { Note(listOf(c.kind, c.sex, c.characterName).filter { it.isNotEmpty() }.joinToString(", ")) }
        val feeling = state.outing?.after(day.steps)?.moodName ?: c.moodName
        if (feeling.isNotEmpty()) item { Note("Adesso: ${feeling.lowercase()}") }
        c.hint?.let { item { Note(it) } }
        item { Line("Giochi", "Quattro, fatti per il polso") { onOpen("giochi") } }
    }
    if (!stepsAllowed) item { Line("Attiva i passi", "Serve il tuo permesso", onClick = onAskSteps) }
    item { Line("${num(day.steps)} passi oggi", "${day.floors} piani, ${day.walkMinutes} min di cammino") { onOpen("attivita") } }
    if (c != null) item { Line("Trasferisci nel giardino", if (state.busy) "Un attimo..." else null, enabled = !state.busy) { onReturn(c) } }
    item {
        val last = if (state.lastSync == 0L) "Mai collegato" else "Ultima volta alle " + Instant.ofEpochMilli(state.lastSync).atZone(ZoneId.systemDefault()).format(CLOCK)
        Line(if (state.byPhone) "Allinea con il telefono" else "Aggiorna", state.error ?: last, enabled = !state.busy, onClick = onSync)
    }
}

// ---------- giochi ----------
@Composable
fun GamesScreen(name: String, left: Int, best: (String) -> Int, onPlay: (WristGame) -> Unit) = Page {
    item { Title("Giochi") }
    item {
        Note(
            when (left) {
                0 -> "Oggi $name ha già giocato abbastanza per crescere. Ora si gioca per il record."
                1 -> "Ancora una partita fa crescere $name"
                else -> "Ancora $left partite fanno crescere $name"
            },
        )
    }
    items(WRIST_GAMES) { g -> Line(g.name, best(g.key).let { if (it > 0) "Record: ${g.score(it)}" else "Nessun record" }) { onPlay(g) } }
}

// ---------- crescita ----------
@Composable
fun GrownScreen(c: Creature, drawing: Drawing?, onDone: () -> Unit) {
    val haptic = LocalHapticFeedback.current
    LaunchedEffect(c.id, c.stage) { repeat(3) { haptic.performHapticFeedback(HapticFeedbackType.LongPress); delay(220) } }
    Column(
        Modifier.fillMaxSize().background(Gm.Prato).clickable(onClick = onDone).padding(horizontal = 24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("${c.name} è cresciut${if (c.sex == "femmina") "a" else "o"}!", color = Gm.Linfa, fontSize = 17.sp, fontFamily = Titoli, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center, maxLines = 2)
        drawing?.let { GermoglioArt(it, Modifier.size(118.dp), zoom = zoomFor(c.stage)) }
        Text(c.kind, color = Gm.Sole, fontSize = 17.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
    }
}

// ---------- mattoncini ----------
@Composable
internal fun Page(content: androidx.wear.compose.foundation.lazy.ScalingLazyListScope.() -> Unit) {
    val list = rememberScalingLazyListState()
    Scaffold(Modifier.background(Gm.Nero), positionIndicator = { PositionIndicator(list) }) {
        ScalingLazyColumn(Modifier.fillMaxSize(), state = list, content = content)
    }
}

@Composable
internal fun Title(text: String) = Text(
    text, color = Gm.Linfa, fontSize = 19.sp, fontFamily = Titoli, fontWeight = FontWeight.Bold,
    textAlign = TextAlign.Center, maxLines = 2, modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
)

@Composable
internal fun Note(text: String, warn: Boolean = false) = Text(
    text, color = if (warn) Gm.Sole else Gm.Nebbia, fontSize = 14.sp, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp),
)

@Composable
internal fun Line(text: String, detail: String?, enabled: Boolean = true, onClick: () -> Unit = {}) = Chip(
    onClick = onClick,
    enabled = enabled,
    label = { Text(text, maxLines = 2, overflow = TextOverflow.Ellipsis) },
    secondaryLabel = detail?.let { { Text(it, maxLines = 2, overflow = TextOverflow.Ellipsis) } },
    colors = ChipDefaults.secondaryChipColors(),
    modifier = Modifier.fillMaxWidth(),
)
