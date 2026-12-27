package com.sme1211.germoglio.core

import java.io.IOException
import kotlin.random.Random
import kotlin.test.Test
import kotlin.test.assertContentEquals
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNull
import kotlin.test.assertTrue

class TapTest {
    /** Testo che non si comprime bene, come un anno di giorni: tanti pezzi. */
    private fun long(seed: Int, n: Int = 20_000) = Random(seed).let { r -> String(CharArray(n) { 'a' + r.nextInt(26) }) }

    private class Phone(var sheet: String?) {
        val got = mutableListOf<String>()
        val card = TapCard({ sheet }, { got += it })
    }

    @Test
    fun `in un tocco i due fogli si incrociano, corti o lunghi`() {
        for ((a, b) in listOf("ciao" to "è qui: \u2028 \"virgolette\"", long(1) to long(2, 100), long(3, 50) to long(4))) {
            val p = Phone(a)
            var top = 0
            var biggest = 0
            val text = TapReader({ biggest = maxOf(biggest, it.size); p.card.answer(it).also { r -> biggest = maxOf(biggest, r.size) } }, { top = it }).swap(b)
            assertEquals(a, text)
            assertEquals(listOf(b), p.got)
            assertEquals(100, top)
            assertTrue(biggest <= 250, "comando da $biggest byte")
        }
    }

    @Test
    fun `se si staccano prima della fine nessuno ha ricevuto niente, e il tocco dopo riparte da capo`() {
        val total = Phone(long(5, 2000)).let { p -> var n = 0; TapReader({ n++; p.card.answer(it) }).swap(long(6, 2000)); n }
        for (cut in 0 until total) {
            val p = Phone(long(5, 2000))
            var n = 0
            assertFailsWith<IOException> { TapReader({ if (n++ == cut) throw IOException("staccati"); p.card.answer(it) }).swap(long(6, 2000)) }
            assertTrue(p.got.isEmpty(), "taglio al comando $cut")
            p.card.lost()
            assertEquals(long(5, 2000), TapReader(p.card::answer).swap(long(6, 2000)))
            assertEquals(1, p.got.size)
        }
    }

    @Test
    fun `se si perde solo l'ultima risposta, chi offre sa e chi riceve ritenta`() {
        val p = Phone("offerta")
        assertFailsWith<IOException> { TapReader({ val r = p.card.answer(it); if (it[1] == 0xE0.toByte()) throw IOException("staccati"); r }).swap("ricevo") }
        assertEquals(listOf("ricevo"), p.got)
        p.sheet = "offerta, già data a te"
        assertEquals("offerta, già data a te", TapReader(p.card::answer).swap("ricevo"))
    }

    @Test
    fun `il foglio resta fermo durante il tocco anche se la pagina lo cambia`() {
        val p = Phone(long(7))
        var n = 0
        assertEquals(long(7), TapReader({ if (n++ == 5) p.sheet = "altro"; p.card.answer(it) }).swap("x"))
    }

    @Test
    fun `senza offerta, con un'altra app o con comandi a caso non succede niente`() {
        val none = Phone(null)
        assertEquals("6A82", assertFailsWith<TapReader.NoOffer> { TapReader(none.card::answer).swap("x") }.code)
        val p = Phone("offerta")
        val r = Random(8)
        for (i in 0 until 5000) p.card.answer(r.nextBytes(r.nextInt(0, 40)))
        p.card.answer(byteArrayOf(0, 0xA4.toByte(), 4, 0, Tap.AID.size.toByte()) + Tap.AID)
        for (i in 0 until 5000) p.card.answer(byteArrayOf(0x80.toByte(), listOf(0xD0, 0xB0, 0xE0)[r.nextInt(3)].toByte(), 0, r.nextInt(4).toByte()) + r.nextBytes(r.nextInt(0, 30)))
        assertTrue(p.got.isEmpty())
        assertFailsWith<TapReader.OtherVersion> { TapReader({ byteArrayOf(9, 0, 0, 0, 9, 0x90.toByte(), 0) }).swap("x") }
    }

    @Test
    fun `un pacchetto che si gonfia troppo non si apre`() {
        assertFailsWith<IOException> { Tap.unpack(Tap.pack("a".repeat(Tap.MAX_TEXT + 1))) }
        assertEquals("a".repeat(1000), Tap.unpack(Tap.pack("a".repeat(1000))))
    }

    @Test
    fun `il nome della tessera è quello scritto per Android`() {
        assertContentEquals("F04745524D4F474C494F".chunked(2).map { it.toInt(16).toByte() }.toByteArray(), Tap.AID)
        assertNull(Phone(null).sheet)
    }
}
