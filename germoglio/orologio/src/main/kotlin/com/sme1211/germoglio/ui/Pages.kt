package com.sme1211.germoglio.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.material.Text
import com.sme1211.germoglio.core.DayTotals
import java.time.LocalDate
import java.time.format.TextStyle
import java.util.Locale

// ---------- la prima volta ----------
@Composable
fun WelcomeScreen(busy: Boolean, error: String?, onPhone: () -> Unit, onCode: () -> Unit, onActivity: () -> Unit) = Page {
    item { Title("Germoglio") }
    item { Note(if (busy) "Un attimo..." else error ?: "Da dove arrivano i tuoi Germogli?", warn = error != null && !busy) }
    item { Line("Dal telefono", "L'app Germoglio, già aperta una volta", enabled = !busy, onClick = onPhone) }
    item { Line("Dal server di casa", "Con il codice", enabled = !busy, onClick = onCode) }
    item { Note("Senza collegare niente:") }
    item { Line("Attività", null, onClick = onActivity) }
}

// ---------- attività ----------
/** Passi, piani, cammino e sonno contati dall'orologio: tutto sul polso, senza telefono e senza rete. */
@Composable
fun ActivityScreen(days: List<DayTotals>, stepsAllowed: Boolean, onAskSteps: () -> Unit) = Page {
    val today = days.last()
    val before = days.dropLast(1).filter { it.steps > 0 }
    item { Title("Attività") }
    if (!stepsAllowed) item { Line("Attiva i passi", "Serve il tuo permesso", onClick = onAskSteps) }
    item { Text(num(today.steps), color = Gm.Foglia, fontSize = 34.sp, fontWeight = FontWeight.Bold) }
    item { Note("passi oggi") }
    item { Canvas(Modifier.fillMaxWidth().height(64.dp).padding(horizontal = 14.dp).semantics { contentDescription = "Passi degli ultimi sette giorni" }) { bars(days) } }
    item {
        Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp)) {
            for (d in days) Text(
                LocalDate.parse(d.date).dayOfWeek.getDisplayName(TextStyle.NARROW, Locale.ITALY), Modifier.weight(1f),
                color = if (d === today) Gm.Linfa else Gm.Nebbia, fontSize = 14.sp, textAlign = TextAlign.Center,
            )
        }
    }
    if (before.isNotEmpty()) item { Note("Nei giorni prima, in media ${num(before.sumOf { it.steps } / before.size)}") }
    item { Line("${today.walkMinutes} minuti", "di cammino a passo svelto") }
    item { Line("${today.floors} piani", "saliti oggi") }
    if (today.sleepMinutes > 0) item { Line("${today.sleepMinutes / 60} h ${today.sleepMinutes % 60} min", "di sonno") }
}

private fun DrawScope.bars(days: List<DayTotals>) {
    val top = days.maxOf { it.steps }.coerceAtLeast(1_000)
    val slot = size.width / days.size
    val wide = slot * 0.56f
    drawLine(Gm.Muschio, Offset(0f, size.height), Offset(size.width, size.height), 2.dp.toPx())
    days.forEachIndexed { i, d ->
        val high = (size.height * d.steps / top).coerceAtLeast(3.dp.toPx())
        drawRoundRect(if (i == days.lastIndex) Gm.Foglia else Gm.Prato, Offset(slot * i + (slot - wide) / 2, size.height - high), Size(wide, high), CornerRadius(wide / 3))
    }
}
