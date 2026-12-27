package com.sme1211.germoglio.core

import java.time.LocalDateTime
import java.time.ZoneId
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

class PocketTest {
    private val rome = ZoneId.of("Europe/Rome")
    private fun at(day: Int, hour: Int, minute: Int = 0) = LocalDateTime.of(2026, 6, day, hour, minute).atZone(rome).toInstant().toEpochMilli()
    private val boot = at(1, 0)

    @Test
    fun `la prima lettura non inventa passi, poi contano le differenze`() {
        val a = Pocket().read(8000, at(1, 10), boot, rome)
        assertTrue(a.days().isEmpty())
        val b = a.read(9000, at(1, 10, 10), boot, rome).read(9000, at(1, 10, 25), boot, rome)
        assertEquals(DayTotals("2026-06-01", steps = 1000, walkMinutes = 10), b.days().single())
    }

    @Test
    fun `mezzanotte e sera dividono i passi`() {
        val p = Pocket().read(0, at(1, 20, 45), boot, rome).read(3000, at(1, 21, 15), boot, rome)
        assertEquals(3000, p.days().single().steps)
        assertEquals(1500, p.days().single().nightSteps)
        val q = p.read(4000, at(2, 2, 45), boot, rome)
        assertEquals(listOf(3500, 500), q.days().map { it.steps })
        assertEquals(2000, q.days().first().nightSteps)
        assertEquals(0, q.days().last().nightSteps)
    }

    @Test
    fun `una passeggiata tutta di sera conta come sera`() {
        val p = Pocket().read(100, at(1, 22), boot, rome).read(1100, at(1, 22, 10), boot, rome)
        assertEquals(1000, p.days().single().nightSteps)
    }

    @Test
    fun `dopo un riavvio il sensore riparte da zero`() {
        val a = Pocket().read(5000, at(1, 9), boot, rome).read(6000, at(1, 9, 30), boot, rome)
        assertEquals(1200, a.read(200, at(1, 11), at(1, 10), rome).days().single().steps)
        assertEquals(8000, a.read(7000, at(1, 12), at(1, 10), rome).days().single().steps, "anche se ha già superato il numero di prima")
    }

    @Test
    fun `l'orologio del telefono spostato indietro non toglie niente`() {
        val a = Pocket().read(0, at(1, 9), boot, rome).read(500, at(1, 10), boot, rome)
        assertEquals(500, a.read(900, at(1, 8), boot, rome).days().single().steps)
    }

    @Test
    fun `nomi, indirizzi e token`() {
        for (ok in listOf("index.html", "comune/draw.js", "giochi-attivi.js")) assertTrue(Safe.file(ok), ok)
        for (no in listOf("../x.js", "/etc/x.y", "comune/../x.js", "a/b.js", "", "x", "comune\\x.js")) assertFalse(Safe.file(no), no)
        assertEquals("http://192.168.1.20", Safe.home("192.168.1.20"))
        assertEquals("http://10.0.2.2:8080", Safe.home(" http://10.0.2.2:8080/ "))
        assertEquals("https://germoglio.example.it", Safe.home("https://germoglio.example.it"))
        for (no in listOf("http://example.it", "http://8.8.8.8", "ftp://192.168.1.1", "http://a@192.168.1.1", "http://192.168.1.1/x", "", "http://192.168.1.999")) assertNull(Safe.home(no), no)
        val base = "https://github.com/Sme1211/germoglio/releases/"
        assertTrue(Safe.download(base + "download/v0.9.0/germoglio-telefono-0.9.0.apk", base))
        for (no in listOf(base + "../x", "http://github.com/x", base, base + "a/b", base + "download/v0.9.0/../../x.apk", base + "download/v0.9.0/..", base + "download/v0.9.0/a/b.apk", base + "download/altro/x.apk", "https://github.com/Altri/germoglio/releases/download/v0.9.0/x.apk")) assertFalse(Safe.download(no, base), no)
        assertEquals("abc" to """{"id":"1"}""", Safe.splitToken("""{"id":"1","token":"abc"}"""))
        assertEquals(null to "[1]", Safe.splitToken("[1]"))
        assertEquals(null to "ciao", Safe.splitToken("ciao"))
    }

    private val out = Outside("https://giardino.esempio.it", "a1".repeat(16) + ".access", "b2".repeat(32), "c3".repeat(12))
    private fun told(o: Outside) = """{"fuori":{"url":"${o.url}","id":"${o.id}","segreto":"${o.segreto}","casa":"${o.casa}","altro":1}}"""

    @Test
    fun `la strada da fuori casa accetta solo https e chiavi fatte bene`() {
        assertEquals(out, Safe.outside(told(out)))
        val nuova = out.copy(segreto = "cfast_" + "aZ9b".repeat(12))
        assertEquals(nuova, Safe.outside(told(nuova)))
        for (no in listOf(out.copy(segreto = "x y".repeat(20)), out.copy(url = "http://192.168.1.2"), out.copy(url = "https://a.it/x"), out.copy(id = "x"), out.copy(segreto = "b2"), out.copy(casa = ""))) assertNull(Safe.outside(told(no)), no.toString())
        for (no in listOf("", "null", "[]", "{}", """{"fuori":null}""", """{"fuori":{"url":"https://a.it"}}""")) assertNull(Safe.outside(no), no)
    }

    @Test
    fun `casa o fuori si decide da chi risponde, non dal numero`() {
        var now = 1_000_000L; var who: String? = out.casa; var asked = 0
        val road = Road({ now }) { asked++; who }
        assertEquals("", road.via); assertFalse(road.away("http://192.168.1.2", out)); assertEquals("casa", road.via)
        who = "d4".repeat(12); assertFalse(road.away("http://192.168.1.2", out)); assertEquals(1, asked)
        now += 60_000; assertTrue(road.away("http://192.168.1.2", out)); assertEquals("fuori", road.via)
        who = out.casa; road.forget(); assertFalse(road.away("http://192.168.1.2", out))
    }
}
