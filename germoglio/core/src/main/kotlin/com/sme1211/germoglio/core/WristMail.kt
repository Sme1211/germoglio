package com.sme1211.germoglio.core

import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerializationException
import kotlinx.serialization.Serializable
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.util.zip.GZIPInputStream
import java.util.zip.GZIPOutputStream

/** Una domanda dell'orologio al telefono: la stessa che farebbe al server di casa. */
@Serializable
data class WristAsk(val m: String, val p: String, val b: String = "")

/** La risposta: stato come quello di una pagina web, e testo. */
@Serializable
data class WristReply(val s: Int, val t: String)

/** Le buste tra orologio e telefono. Compresse, perché via Bluetooth ogni messaggio può portare circa 100 KB. */
object WristMail {
    const val PATH = "/germoglio/domanda"
    /** Come si riconosce, tra gli apparecchi collegati, il telefono con l'app Germoglio (res/values/wear.xml). */
    const val PHONE = "germoglio_telefono"
    const val MAX_BYTES = 100_000
    private const val MAX_TEXT = 2_000_000

    fun pack(ask: WristAsk): ByteArray? = pack(WristAsk.serializer(), ask)
    fun pack(reply: WristReply): ByteArray = pack(WristReply.serializer(), reply)
        ?: pack(WristReply.serializer(), WristReply(413, """{"errore":"Troppe cose per il Bluetooth"}"""))!!
    fun ask(bytes: ByteArray): WristAsk? = open(WristAsk.serializer(), bytes)?.takeIf { it.m in setOf("GET", "POST") && PLACE.matches(it.p) }
    fun reply(bytes: ByteArray): WristReply? = open(WristReply.serializer(), bytes)

    private val PLACE = Regex("""/api/[a-z0-9/-]{1,80}(\?[A-Za-z0-9=&%._-]{0,200})?""")

    private fun <T> pack(type: KSerializer<T>, value: T): ByteArray? {
        val out = ByteArrayOutputStream()
        GZIPOutputStream(out).use { it.write(GermoglioJson.encodeToString(type, value).encodeToByteArray()) }
        return out.toByteArray().takeIf { it.size <= MAX_BYTES }
    }

    private fun <T> open(type: KSerializer<T>, bytes: ByteArray): T? {
        if (bytes.size > MAX_BYTES) return null
        return try {
            val text = GZIPInputStream(ByteArrayInputStream(bytes)).use { from ->
                val out = ByteArrayOutputStream()
                val buffer = ByteArray(16_384)
                while (true) {
                    val n = from.read(buffer)
                    if (n < 0) break
                    out.write(buffer, 0, n)
                    if (out.size() > MAX_TEXT) return null
                }
                out.toByteArray().decodeToString()
            }
            GermoglioJson.decodeFromString(type, text)
        } catch (_: IOException) {
            null
        } catch (_: SerializationException) {
            null
        }
    }
}
