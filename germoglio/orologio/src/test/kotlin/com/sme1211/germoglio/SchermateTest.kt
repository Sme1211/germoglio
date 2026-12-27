package com.sme1211.germoglio

import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.activity.ComponentActivity
import androidx.compose.runtime.Composable
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import com.sme1211.germoglio.core.Creature
import com.sme1211.germoglio.core.DayTotals
import com.sme1211.germoglio.core.Drawing
import com.sme1211.germoglio.core.Outing
import com.sme1211.germoglio.core.Place
import com.sme1211.germoglio.core.Snapshot
import com.sme1211.germoglio.data.HomeState
import com.sme1211.germoglio.ui.MenuScreen
import com.sme1211.germoglio.core.Bees
import com.sme1211.germoglio.core.Breath
import com.sme1211.germoglio.core.Dew
import com.sme1211.germoglio.core.Rope
import com.sme1211.germoglio.core.Round
import com.sme1211.germoglio.core.SvgReader
import com.sme1211.germoglio.core.WRIST_GAMES
import com.sme1211.germoglio.core.WalkMood
import com.sme1211.germoglio.ui.ChooseScreen
import com.sme1211.germoglio.ui.CompanionScreen
import com.sme1211.germoglio.ui.Field
import com.sme1211.germoglio.ui.GamesScreen
import com.sme1211.germoglio.ui.GermoglioTheme
import com.sme1211.germoglio.ui.GrownScreen
import com.sme1211.germoglio.ui.IntroScreen
import com.sme1211.germoglio.ui.Outcome
import com.sme1211.germoglio.ui.PairScreen
import com.sme1211.germoglio.ui.ResultScreen
import com.sme1211.germoglio.ui.ActivityScreen
import com.sme1211.germoglio.ui.WelcomeScreen
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File
import kotlin.random.Random

/** Disegna le schermate come sul Galaxy Watch 4 da 44 mm (450 x 450 px) e le salva in build/schermate. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "w225dp-h225dp-round-watch-xhdpi", application = android.app.Application::class)
class SchermateTest {
    @get:Rule
    val rule = createAndroidComposeRule<ComponentActivity>()

    private val drawings: List<Drawing> = File("../core/src/test/resources/disegni/tutti.txt").readLines().filter { it.isNotBlank() }.map(SvgReader::read)
    private val peggy = Creature("a1", "Peggy", sex = "femmina", character = "burlone", characterName = "burlona", stage = 1, kind = "Germoglio", progress = 0.6f)

    private fun shoot(name: String, content: @Composable () -> Unit) {
        rule.setContent { GermoglioTheme(content) }
        rule.waitForIdle()
        val view = rule.activity.window.decorView
        val image = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
        rule.runOnUiThread { view.draw(Canvas(image)) }
        File("build/schermate").apply { mkdirs() }.resolve("$name.png").outputStream().use { image.compress(Bitmap.CompressFormat.PNG, 100, it) }
        val colors = (0 until image.width step 5).flatMap { x -> (0 until image.height step 5).map { y -> image.getPixel(x, y) } }.toSet().size
        assertTrue("schermata vuota: $name, $colors colori", colors > 5)
    }

    @Test
    fun insieme() = shoot("insieme") {
        CompanionScreen(peggy, { drawings[1] }, null, DayTotals("2026-12-22", steps = 3421), 1, false, "15:20", true, { true }, {}, {})
    }

    @Test
    fun adulta() = shoot("adulta") {
        CompanionScreen(peggy.copy(stage = 3, kind = "Esploratrice"), { drawings[8] }, Outing("a1", walk = listOf(WalkMood(9000, "stanco", "Stanca", listOf("Quanta strada... mi fanno male i piedini")))), DayTotals("2026-12-22", steps = 12840), 0, false, "09:05", true, { true }, {}, {})
    }

    @Test
    fun abbina() = shoot("abbina") { PairScreen(false, null) {} }

    @Test
    fun scegli() = shoot("scegli") {
        ChooseScreen(listOf(peggy.copy(stage = 0, kind = "Seme"), peggy.copy(id = "b2", name = "Bruno", kind = "Arbusto")), { if (it.id == "a1") drawings[0] else drawings[2] }, false, null, {}, {}, {})
    }

    @Test
    fun cresciuta() = shoot("cresciuta") { GrownScreen(peggy, drawings[1]) {} }

    /** Una partita già avviata, ferma a metà. */
    private fun field(name: String, round: Round, seconds: Float, stage: Int, ready: (Round) -> Boolean = { true }, move: (Round) -> Unit) {
        while (round.time < seconds || !ready(round)) { move(round); round.step(1 / 60f) }
        shoot(name) { Field(round, { 0L }, stage) { drawings[if (stage == 3) 11 else 1] } }
    }

    @Test
    fun rugiada() = field("gioco-rugiada", Dew(Random(4)), 12f, 1) { (it as Dew).drops.firstOrNull()?.let { d -> it.drag(d.x, d.y) } }

    @Test
    fun apine() = field("gioco-apine", Bees(Random(9)), 14f, 3) { g -> (g as Bees).bees.minByOrNull { it.left }?.let { b -> g.drag(kotlin.math.cos(b.angle), kotlin.math.sin(b.angle)) } }

    @Test
    fun corda() = field("gioco-corda", Rope(Random(1)), 6.2f, 1) { if ((it as Rope).untilPass < Rope.JUMP / 2) it.press(0f, 0f) }

    @Test
    fun cordaSotto() = field("gioco-corda-salto", Rope(Random(1)), 6.2f, 3, { (it as Rope).height > 0.9f }) { if ((it as Rope).untilPass < Rope.JUMP / 2) it.press(0f, 0f) }

    @Test
    fun respiro() = field("gioco-respiro", Breath(Random(1)), 13.2f, 1) { it.press(0f, 0f) }

    @Test
    fun menu() = shoot("menu") { MenuScreen(HomeState(deviceId = "io", snapshot = Snapshot(creatures = listOf(peggy.copy(place = Place("io"))))), true, {}, {}, {}, {}) }

    @Test
    fun giochi() = shoot("giochi") { GamesScreen("Peggy", 2, { if (it == "corda") 31 else 0 }) {} }

    @Test
    fun regole() = shoot("gioco-regole") { IntroScreen(WRIST_GAMES[0], 24) {} }

    @Test
    fun risultato() = shoot("gioco-risultato") { ResultScreen(WRIST_GAMES[1], "Peggy", 42, Outcome(true, true, "Mi sono divertita un sacco"), {}, {}) }

    @Test
    fun benvenuto() = shoot("benvenuto") { WelcomeScreen(false, null, {}, {}, {}) }

    @Test
    fun attivita() = shoot("attivita") {
        ActivityScreen(listOf(5200, 8100, 3900, 11020, 7400, 9650, 6431).mapIndexed { i, n -> DayTotals("2026-12-${17 + i}", steps = n, floors = 6, walkMinutes = 38, sleepMinutes = 432) }, true) {}
    }
}
