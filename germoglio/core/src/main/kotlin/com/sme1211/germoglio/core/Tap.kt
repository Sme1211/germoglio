package com.sme1211.germoglio.core

import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.security.MessageDigest
import java.util.zip.GZIPInputStream
import java.util.zip.GZIPOutputStream

/**
 * Un tocco tra due telefoni. Uno fa la tessera ([TapCard]), l'altro la legge ([TapReader]); in un tocco solo si
 * passano un foglio ciascuno. Il lettore consegna il suo, prende l'altro e infine dice "fine": solo allora la
 * tessera tiene il foglio ricevuto, e solo se risponde di sì lo tiene anche il lettore. Se i telefoni si staccano
 * prima, nessuno dei due ha ricevuto niente. Se si staccano proprio sull'ultima risposta la tessera sa e il lettore
 * no: basta un altro tocco (vedi giochi-server/comune/scambi.js).
 */
object Tap {
    /** F0 vuol dire "nome privato", poi GERMOGLIO in ASCII. Uguale in res/xml/tessera.xml. */
    val AID: ByteArray = byteArrayOf(0xF0.toByte()) + "GERMOGLIO".encodeToByteArray()
    const val VERSION = 1
    /** Pezzi piccoli: alcuni telefoni non passano più di 253 byte alla volta. */
    const val CHUNK = 240
    const val MAX_PACKED = 200_000
    const val MAX_TEXT = 600_000

    internal const val PUT = 0xD0
    internal const val GET = 0xB0
    internal const val END = 0xE0
    internal val OK = bytes(0x90, 0x00)
    internal val NOTHING = bytes(0x6A, 0x82)
    internal val WRONG = bytes(0x69, 0x85)

    internal fun bytes(vararg v: Int) = ByteArray(v.size) { v[it].toByte() }
    internal fun mark(data: ByteArray): ByteArray = MessageDigest.getInstance("SHA-256").digest(data).copyOf(8)
    internal fun int(n: Int) = bytes(n shr 24, n shr 16, n shr 8, n)
    internal fun int(b: ByteArray, at: Int) = (0..3).fold(0) { n, i -> (n shl 8) or (b[at + i].toInt() and 0xFF) }
    internal fun percent(done: Int, all: Int) = if (all == 0) 0 else (done.toLong() * 100 / all).toInt().coerceIn(0, 100)

    fun pack(text: String): ByteArray = ByteArrayOutputStream().also { out -> GZIPOutputStream(out).use { it.write(text.encodeToByteArray()) } }.toByteArray()

    /** Un pacchetto che si gonfia oltre misura non si apre. */
    fun unpack(data: ByteArray): String {
        val out = ByteArrayOutputStream()
        GZIPInputStream(ByteArrayInputStream(data)).use { zip ->
            val buffer = ByteArray(8192)
            while (true) {
                val n = zip.read(buffer)
                if (n < 0) break
                out.write(buffer, 0, n)
                if (out.size() > MAX_TEXT) throw IOException("Foglio troppo grande")
            }
        }
        return out.toByteArray().decodeToString()
    }
}

/** Chi offre: risponde ai comandi dell'altro telefono. [sheet] è null quando non c'è niente da offrire. */
class TapCard(private val sheet: () -> String?, private val got: (String) -> Unit, private val progress: (Int) -> Unit = {}) {
    private var mine: ByteArray? = null
    private var theirs = ByteArrayOutputStream()
    private var next = 0

    fun answer(apdu: ByteArray): ByteArray = try { run(apdu) } catch (_: IOException) { Tap.WRONG } catch (_: IndexOutOfBoundsException) { Tap.WRONG }

    /** I telefoni si sono staccati. True se si era a metà. */
    fun lost(): Boolean = (mine != null).also { clear() }

    private fun clear() { mine = null; theirs = ByteArrayOutputStream(); next = 0 }

    private fun run(a: ByteArray): ByteArray {
        if (a.size < 4) return Tap.WRONG
        val ins = a[1].toInt() and 0xFF
        val index = ((a[2].toInt() and 0xFF) shl 8) or (a[3].toInt() and 0xFF)
        val data = if (a.size > 5) a.copyOfRange(5, 5 + (a[4].toInt() and 0xFF)) else ByteArray(0)
        if (a[0].toInt() == 0 && ins == 0xA4) {
            clear()
            if (!data.contentEquals(Tap.AID)) return Tap.NOTHING
            // Il foglio di adesso, fermo fino alla fine del tocco anche se nel frattempo la pagina lo cambia.
            val packed = Tap.pack(sheet() ?: return Tap.NOTHING)
            mine = packed
            return Tap.bytes(Tap.VERSION) + Tap.int(packed.size) + Tap.OK
        }
        val packed = mine ?: return Tap.WRONG
        return when (ins) {
            Tap.PUT -> {
                if (index != next || theirs.size() + data.size > Tap.MAX_PACKED) return Tap.WRONG
                next++
                theirs.write(data)
                Tap.OK
            }
            Tap.GET -> {
                val from = index * Tap.CHUNK
                if (from >= packed.size) return Tap.WRONG
                val to = minOf(from + Tap.CHUNK, packed.size)
                progress(Tap.percent(to, packed.size))
                packed.copyOfRange(from, to) + Tap.OK
            }
            Tap.END -> {
                val all = theirs.toByteArray()
                if (!data.contentEquals(Tap.mark(all) + Tap.mark(packed))) return Tap.WRONG
                val text = Tap.unpack(all)
                clear()
                got(text)
                Tap.OK
            }
            else -> Tap.WRONG
        }
    }
}

/** Chi riceve: [send] porta un comando all'altro telefono e torna con la risposta. */
class TapReader(private val send: (ByteArray) -> ByteArray, private val progress: (Int) -> Unit = {}) {
    /** [code]: cosa ha risposto l'altro. 6A82 vuol dire che lì nessuno conosce Germoglio, o che la pagina dello scambio è chiusa. */
    class NoOffer(val code: String) : IOException("L'altro telefono si sente, ma non risponde come Germoglio: apri lì la stessa pagina degli scambi")
    class OtherVersion : IOException("L'altro telefono ha una versione diversa del gioco")

    /** Passa [sheet] e restituisce il foglio dell'altro. Un'eccezione vuol dire: qui non è arrivato niente. */
    fun swap(sheet: String): String {
        val hello = send(Tap.bytes(0x00, 0xA4, 0x04, 0x00, Tap.AID.size) + Tap.AID + 0)
        if (!ok(hello) || hello.size != 7) throw NoOffer(hello.takeLast(2).joinToString("") { "%02X".format(it) })
        if (hello[0].toInt() != Tap.VERSION) throw OtherVersion()
        val size = Tap.int(hello, 1)
        if (size !in 1..Tap.MAX_PACKED) throw OtherVersion()
        val mine = Tap.pack(sheet)
        val all = mine.size + size
        for ((i, from) in (mine.indices step Tap.CHUNK).withIndex()) {
            val part = mine.copyOfRange(from, minOf(from + Tap.CHUNK, mine.size))
            command(Tap.PUT, i, part)
            progress(Tap.percent(from + part.size, all))
        }
        val theirs = ByteArrayOutputStream()
        while (theirs.size() < size) {
            val part = command(Tap.GET, theirs.size() / Tap.CHUNK, null)
            if (part.isEmpty()) throw IOException("Risposta vuota")
            theirs.write(part)
            progress(Tap.percent(mine.size + theirs.size(), all))
        }
        val packed = theirs.toByteArray()
        val text = Tap.unpack(packed)
        command(Tap.END, 0, Tap.mark(mine) + Tap.mark(packed))
        return text
    }

    private fun ok(r: ByteArray) = r.size >= 2 && r.copyOfRange(r.size - 2, r.size).contentEquals(Tap.OK)

    private fun command(ins: Int, index: Int, data: ByteArray?): ByteArray {
        val head = Tap.bytes(0x80, ins, index shr 8, index)
        val r = send(if (data == null) head + 0 else head + data.size.toByte() + data)
        if (!ok(r)) throw IOException("Tocco interrotto")
        return r.copyOf(r.size - 2)
    }
}
