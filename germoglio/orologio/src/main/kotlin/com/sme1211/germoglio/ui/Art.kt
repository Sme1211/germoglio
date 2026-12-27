package com.sme1211.germoglio.ui

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.keyframes
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.vector.PathParser
import com.sme1211.germoglio.core.Drawing
import com.sme1211.germoglio.core.Figure
import com.sme1211.germoglio.core.Geometry
import com.sme1211.germoglio.core.Gradient
import com.sme1211.germoglio.core.Group
import com.sme1211.germoglio.core.Move
import com.sme1211.germoglio.core.Node
import com.sme1211.germoglio.core.Paint

// Il disegno del server, preparato una volta sola in forme pronte da dipingere a ogni fotogramma.
private sealed interface Ready
private class ReadyGroup(val moves: List<Move>, val clip: Path?, val part: String?, val children: List<Ready>) : Ready
private class ReadyFigure(val path: Path, val fill: Brush?, val stroke: Brush?, val width: Float, val alpha: Float) : Ready

/** Posa del momento: respiro 0..1, dondolio in gradi, occhi 0..1, salto 0..1. */
private class Pose(val breath: Float, val sway: Float, val eyes: Float, val hop: Float)

private fun Geometry.toPath(): Path = when (this) {
    is Geometry.Outline -> PathParser().parsePathString(d).toPath()
    is Geometry.Oval -> Path().also { it.addOval(Rect(cx - rx, cy - ry, cx + rx, cy + ry)) }
    is Geometry.Box -> Path().also { it.addRoundRect(RoundRect(x, y, x + width, y + height, CornerRadius(radius))) }
}

private fun Paint.toBrush(path: Path, gradients: Map<String, Gradient>): Brush? = when (this) {
    is Paint.Solid -> SolidColor(Color(argb))
    is Paint.Shade -> gradients[id]?.let { g ->
        val stops = g.stops.map { it.offset to Color(it.argb) }.toTypedArray()
        val box = path.getBounds()
        if (g.radial) Brush.radialGradient(*stops, center = box.center, radius = maxOf(box.width, box.height) / 2)
        else Brush.linearGradient(*stops, start = box.topLeft, end = box.bottomRight)
    }
}

private fun prepare(node: Node, drawing: Drawing): Ready = when (node) {
    is Group -> ReadyGroup(node.moves, node.clip?.let { drawing.clips[it] }?.toPath(), node.part, node.children.map { prepare(it, drawing) })
    is Figure -> {
        val path = node.geometry.toPath()
        ReadyFigure(path, node.fill?.toBrush(path, drawing.gradients), node.stroke?.toBrush(path, drawing.gradients), node.strokeWidth, node.opacity)
    }
}

private val FEET = Offset(120f, 236f)

private fun DrawScope.paint(node: Ready, pose: Pose) {
    when (node) {
        is ReadyFigure -> {
            node.fill?.let { drawPath(node.path, it, alpha = node.alpha) }
            node.stroke?.let { drawPath(node.path, it, alpha = node.alpha, style = Stroke(node.width, cap = StrokeCap.Round, join = StrokeJoin.Round)) }
        }
        is ReadyGroup -> withTransform({
            for (m in node.moves) when (m) {
                is Move.Shift -> translate(m.x, m.y)
                is Move.Turn -> rotate(m.degrees, Offset.Zero)
                is Move.Scale -> scale(m.x, m.y, Offset.Zero)
            }
            when (node.part) {
                "salto" -> translate(0f, -30f * pose.hop) // tutto intero, piedi e coda compresi
                "respiro" -> scale(1f + 0.025f * pose.breath, 1f - 0.035f * pose.breath, FEET)
                "ciuffo" -> rotate(pose.sway, Offset(0f, 3f))
                "umore" -> translate(0f, -1.3f * pose.sway)
                "occhio" -> scale(1f, pose.eyes, Offset.Zero)
            }
            node.clip?.let { clipPath(it) }
        }) { node.children.forEach { paint(it, pose) } }
    }
}

/** I piccoli occupano poco spazio nel disegno: sullo schermo del polso si avvicinano. */
fun zoomFor(stage: Int): Float = floatArrayOf(1.3f, 1.5f, 1.25f, 1f)[stage.coerceIn(0, 3)]

/** Il Germoglio disegnato e animato. [hop] si legge a ogni fotogramma: 0 a terra, 1 in cima al salto. */
@Composable
fun GermoglioArt(drawing: Drawing, modifier: Modifier = Modifier, alive: Boolean = true, zoom: Float = 1f, hop: () -> Float = { 0f }) {
    val nodes = remember(drawing) { drawing.nodes.map { prepare(it, drawing) } }
    val pose: () -> Pose = if (alive) {
        val clock = rememberInfiniteTransition(label = "vita")
        val breath by clock.animateFloat(0f, 1f, infiniteRepeatable(tween(1700), RepeatMode.Reverse), label = "respiro")
        val sway by clock.animateFloat(-3f, 3f, infiniteRepeatable(tween(2300), RepeatMode.Reverse), label = "ciuffo")
        val eyes by clock.animateFloat(
            1f, 1f,
            infiniteRepeatable(keyframes {
                durationMillis = 5200
                1f at 4900 using LinearEasing
                0.08f at 5050 using LinearEasing
                1f at 5200 using LinearEasing
            }),
            label = "occhi",
        );
        { Pose(breath, sway, eyes, hop()) }
    } else {
        { Pose(0f, 0f, 1f, 0f) }
    }
    Canvas(modifier) {
        val fit = minOf(size.width / drawing.width, size.height / drawing.height)
        val now = pose()
        withTransform({
            translate((size.width - drawing.width * fit) / 2, (size.height - drawing.height * fit) / 2)
            scale(fit, fit, Offset.Zero)
            translate(-drawing.x, -drawing.y)
            scale(zoom, zoom, FEET)
        }) { nodes.forEach { paint(it, now) } }
    }
}
