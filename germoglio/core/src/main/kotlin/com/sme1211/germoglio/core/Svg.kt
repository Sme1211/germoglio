package com.sme1211.germoglio.core

import org.w3c.dom.Element
import java.io.ByteArrayInputStream
import javax.xml.parsers.DocumentBuilderFactory

/**
 * Legge i disegni dei Germogli prodotti dal server (giochi-server/comune/draw.js).
 * Non è un lettore SVG generico: capisce solo gli elementi che quel file usa, così il disegno
 * si scrive una volta sola e l'orologio lo rifà con i propri mezzi, anche senza rete.
 */
data class Drawing(
    val x: Float,
    val y: Float,
    val width: Float,
    val height: Float,
    val gradients: Map<String, Gradient>,
    val clips: Map<String, Geometry>,
    val nodes: List<Node>,
)

sealed interface Node

data class Group(
    val moves: List<Move>,
    val clip: String?,
    /** respiro, ciuffo, occhio...: le parti che si animano. */
    val part: String?,
    val children: List<Node>,
) : Node

data class Figure(
    val geometry: Geometry,
    val fill: Paint?,
    val stroke: Paint?,
    val strokeWidth: Float,
    val opacity: Float,
) : Node

sealed interface Move {
    data class Shift(val x: Float, val y: Float) : Move
    data class Turn(val degrees: Float) : Move
    data class Scale(val x: Float, val y: Float) : Move
}

sealed interface Geometry {
    data class Outline(val d: String) : Geometry
    data class Oval(val cx: Float, val cy: Float, val rx: Float, val ry: Float) : Geometry
    data class Box(val x: Float, val y: Float, val width: Float, val height: Float, val radius: Float) : Geometry
}

sealed interface Paint {
    /** Colore ARGB. */
    data class Solid(val argb: Int) : Paint
    data class Shade(val id: String) : Paint
}

data class Stop(val offset: Float, val argb: Int)
data class Gradient(val radial: Boolean, val stops: List<Stop>)

class DrawingError(message: String) : Exception(message)

object SvgReader {
    fun read(svg: String): Drawing {
        // Il server è in casa, ma un documento con DOCTYPE non serve mai: si rifiuta.
        if (svg.contains("<!DOCTYPE", ignoreCase = true)) throw DrawingError("DOCTYPE non ammesso")
        val root = try {
            DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(ByteArrayInputStream(svg.toByteArray())).documentElement
        } catch (e: Exception) {
            throw DrawingError("disegno illeggibile: ${e.message}")
        }
        if (root.tagName != "svg") throw DrawingError("manca <svg>")
        val box = numbers(root.getAttribute("viewBox"))
        if (box.size != 4) throw DrawingError("viewBox non valido")
        val gradients = mutableMapOf<String, Gradient>()
        val clips = mutableMapOf<String, Geometry>()
        for (defs in root.elements().filter { it.tagName == "defs" }) for (e in defs.elements()) when (e.tagName) {
            "clipPath" -> clips[e.getAttribute("id")] = geometry(e.elements().first())
            "linearGradient", "radialGradient" -> gradients[e.getAttribute("id")] = Gradient(
                radial = e.tagName == "radialGradient",
                stops = e.elements().map { Stop(it.number("offset"), color(it.getAttribute("stop-color"), it.number("stop-opacity", 1f))) },
            )
            else -> throw DrawingError("definizione sconosciuta: ${e.tagName}")
        }
        val nodes = root.elements().filter { it.tagName != "defs" }.map(::node)
        return Drawing(box[0], box[1], box[2], box[3], gradients, clips, nodes)
    }

    private fun node(e: Element): Node = if (e.tagName == "g") {
        Group(moves(e.getAttribute("transform")), link(e.getAttribute("clip-path")), e.getAttribute("class").ifEmpty { null }, e.elements().map(::node))
    } else {
        Figure(
            geometry = geometry(e),
            fill = paint(e.getAttribute("fill").ifEmpty { "#000000" }),
            stroke = paint(e.getAttribute("stroke").ifEmpty { "none" }),
            strokeWidth = e.number("stroke-width", 1f),
            opacity = e.number("opacity", 1f),
        )
    }

    private fun geometry(e: Element): Geometry = when (e.tagName) {
        "path" -> Geometry.Outline(e.getAttribute("d"))
        "circle" -> e.number("r").let { Geometry.Oval(e.number("cx", 0f), e.number("cy", 0f), it, it) }
        "ellipse" -> Geometry.Oval(e.number("cx", 0f), e.number("cy", 0f), e.number("rx"), e.number("ry"))
        "rect" -> Geometry.Box(e.number("x", 0f), e.number("y", 0f), e.number("width"), e.number("height"), e.number("rx", 0f))
        else -> throw DrawingError("figura sconosciuta: ${e.tagName}")
    }

    private val MOVE = Regex("""(\w+)\(([^)]*)\)""")

    private fun moves(text: String): List<Move> = MOVE.findAll(text).map {
        val n = numbers(it.groupValues[2])
        when (it.groupValues[1]) {
            "translate" -> Move.Shift(n[0], n.getOrElse(1) { 0f })
            "rotate" -> Move.Turn(n[0])
            "scale" -> Move.Scale(n[0], n.getOrElse(1) { n[0] })
            else -> throw DrawingError("trasformazione sconosciuta: ${it.value}")
        }
    }.toList()

    private fun link(text: String): String? = Regex("""^url\(#([^)]+)\)$""").find(text)?.groupValues?.get(1)

    private fun paint(text: String): Paint? = when {
        text == "none" -> null
        text.startsWith("url(") -> Paint.Shade(link(text) ?: throw DrawingError("riferimento non valido: $text"))
        else -> Paint.Solid(color(text, 1f))
    }

    private fun color(text: String, opacity: Float): Int {
        val rgb = text.removePrefix("#").takeIf { text.length == 7 }?.toIntOrNull(16) ?: throw DrawingError("colore non valido: $text")
        return ((opacity.coerceIn(0f, 1f) * 255 + 0.5f).toInt() shl 24) or rgb
    }

    private fun numbers(text: String): List<Float> = text.trim().split(Regex("[ ,]+")).map { it.toFloatOrNull() ?: throw DrawingError("numero non valido: $it") }

    private fun Element.number(name: String, default: Float? = null): Float {
        val raw = getAttribute(name)
        if (raw.isEmpty()) return default ?: throw DrawingError("manca $name in <$tagName>")
        return raw.toFloatOrNull() ?: throw DrawingError("$name non è un numero: $raw")
    }

    private fun Element.elements(): List<Element> = (0 until childNodes.length).mapNotNull { childNodes.item(it) as? Element }
}
