package com.sme1211.germoglio.ui

import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.wear.compose.material.Colors
import androidx.wear.compose.material.MaterialTheme

/** Palette di Germoglio, la stessa del giardino. Fondo nero: sull'AMOLED i pixel neri sono spenti. */
object Gm {
    val Nero = Color(0xFF000000)
    val Muschio = Color(0xFF14241B)
    val Prato = Color(0xFF1F3A2A)
    val Foglia = Color(0xFF7BD88F)
    val Linfa = Color(0xFFDDF5CF)
    val Sole = Color(0xFFFFD166)
    val Nebbia = Color(0xFFAEBFB2)
    val Acqua = Color(0xFF8FD3F5)
}

/** Titoli con grazie, come nel marchio Loft 3D Game. */
val Titoli = FontFamily.Serif

@Composable
fun GermoglioTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colors = Colors(
            primary = Gm.Foglia,
            onPrimary = Color(0xFF0A140F),
            secondary = Gm.Sole,
            background = Gm.Nero,
            surface = Gm.Muschio,
            onSurface = Gm.Linfa,
            onBackground = Gm.Linfa,
        ),
        content = content,
    )
}
