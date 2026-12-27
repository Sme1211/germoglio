package com.sme1211.germoglio.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

class CoreTest {
    private val day = "2026-12-22"

    @Test
    fun `i passi non tornano indietro e la sera conta a parte`() {
        val l = Ledger().steps(day, 10, 4000).steps(day, 20, 6000).steps(day, 21, 6500).steps(day, 22, 7200).steps(day, 23, 7000)
        assertEquals(7200, l.day(day).steps)
        assertEquals(1200, l.day(day).nightSteps)
    }

    @Test
    fun `prima lettura gia di sera non inventa passi serali`() {
        val l = Ledger().steps(day, 22, 8000)
        assertEquals(0, l.day(day).nightSteps)
        assertEquals(300, l.steps(day, 23, 8300).day(day).nightSteps)
    }

    @Test
    fun `minuti di passeggiata`() {
        assertEquals(10, Ledger().walk(day, 1000, 600).day(day).walkMinutes)
        assertEquals(3, Ledger().walk(day, 300, 3600).day(day).walkMinutes)
        assertEquals(0, Ledger().walk(day, 5, 5).day(day).walkMinutes)
    }

    @Test
    fun `si manda solo quello che e cambiato`() {
        var l = Ledger().steps(day, 10, 100)
        assertEquals(1, l.unsent().size)
        val sent = l.unsent()
        l = l.steps(day, 11, 150) // arrivano passi mentre l'invio è in corso
        l = l.markSent(sent)
        assertEquals(150, l.unsent().single().steps)
        assertTrue(l.markSent(l.unsent()).unsent().isEmpty())
    }

    @Test
    fun `cure rimaste contando quelle non ancora mandate`() {
        var l = Ledger().care(day, water = true)
        assertEquals(1, l.careLeft(day, true, Today(2, 3), day))
        l = l.markSent(l.unsent())
        assertEquals(1, l.careLeft(day, true, Today(1, 3), day))
        assertEquals(0, l.careLeft(day, true, Today(0, 3), day))
        assertEquals(2, Ledger().careLeft(day, true, Today(0, 0), "2026-12-21"))
    }

    @Test
    fun `il registro non cresce per sempre`() {
        var l = Ledger()
        for (d in 1..28) l = l.steps("2026-12-%02d".format(d), 12, d)
        assertEquals(Ledger.KEEP_DAYS, l.days.size)
        assertEquals("2026-12-28", l.days.keys.max())
    }

    @Test
    fun `legge la risposta del server e ignora i campi nuovi`() {
        val s = GermoglioJson.decodeFromString<Snapshot>(
            """{"now":1,"maxGrowing":3,"creatures":[{"id":"ab","name":"Peggy","sex":"femmina","character":"burlone","characterName":"burlona","stage":3,"stageName":"adulto","kind":"Esploratrice","form":{"name":"Esploratore","axes":["energia"]},"look":"normale","points":1500,"progress":1,"hint":null,"place":{"id":"giardino","name":"Giardino"},"today":{"steps":3,"water":1,"pets":0,"games":3},"sum":{"steps":10.5}}]}""",
        )
        val c = s.creatures.single()
        assertEquals("Esploratrice", c.kind)
        assertTrue(c.inGarden)
        assertEquals(1, c.today.water)
        assertEquals(DaysBody(listOf(DayTotals(day, 5))), GermoglioJson.decodeFromString(GermoglioJson.encodeToString(DaysBody.serializer(), DaysBody(listOf(DayTotals(day, 5))))))
    }

    @Test
    fun `legge tutti i disegni prodotti dal server`() {
        val all = assertNotNull(javaClass.getResource("/disegni/tutti.txt")).readText().trim().lines()
        assertEquals(60, all.size)
        for (svg in all) {
            val d = SvgReader.read(svg)
            val parts = mutableSetOf<String>()
            fun visit(n: Node) {
                when (n) {
                    is Group -> {
                        n.part?.let(parts::add)
                        n.clip?.let { assertTrue(it in d.clips) }
                        n.children.forEach(::visit)
                    }
                    is Figure -> listOfNotNull(n.fill, n.stroke).filterIsInstance<Paint.Shade>().forEach { assertTrue(it.id in d.gradients) }
                }
            }
            d.nodes.forEach(::visit)
            assertTrue("respiro" in parts)
            assertTrue("salto" in parts) // salta intero: piedi e coda compresi
            assertEquals(240f, d.width)
        }
    }

    @Test
    fun `disegni guasti danno un errore chiaro`() {
        assertFailsWith<DrawingError> { SvgReader.read("<svg") }
        assertFailsWith<DrawingError> { SvgReader.read("<!DOCTYPE a><svg viewBox=\"0 0 1 1\"/>") }
        assertFailsWith<DrawingError> { SvgReader.read("<svg viewBox=\"0 0 1 1\"><text/></svg>") }
    }

    @Test
    fun `capisce le risposte vere del server`() {
        val s = GermoglioJson.decodeFromString<Snapshot>(assertNotNull(javaClass.getResource("/risposte/stato.json")).readText())
        val c = s.creatures.first()
        assertTrue(listOf(c.name, c.sex, c.characterName, c.kind, c.moodName).all { it.isNotEmpty() })
        val o = GermoglioJson.decodeFromString<Outing>(assertNotNull(javaClass.getResource("/risposte/fuori.json")).readText())
        assertEquals(c.id, o.id)
        assertTrue(listOf(o.says, o.water, o.pets, o.tooMuchWater, o.tooManyPets, o.night).all { it.isNotEmpty() } && o.walk.size >= 2)
    }

    @Test
    fun `il sonno finisce nel giorno del risveglio`() {
        val hour = 3_600_000L
        var l = Ledger().sleep(true, 0, "2026-12-21").sleep(true, hour, "2026-12-21")
        l = l.sleep(false, 8 * hour, day).sleep(false, 9 * hour, day)
        assertEquals(480, l.day(day).sleepMinutes)
        assertEquals(0, l.day("2026-12-21").sleepMinutes)
        assertEquals(30, Ledger().sleep(true, 0, day).sleep(false, hour / 2, day).day(day).sleepMinutes)
        assertEquals(Ledger.MAX_SLEEP.toInt(), Ledger().sleep(true, 0, day).sleep(false, 90 * hour, day).day(day).sleepMinutes)
    }

    @Test
    fun `fuori casa cambia umore con i passi`() {
        val o = GermoglioJson.decodeFromString<Outing>(
            """{"id":"ab","says":["ciao"],"pets":["prrr"],"tooManyPets":["basta"],"walk":[{"steps":4000,"mood":"orgoglioso","moodName":"Orgogliosa","says":["forti"]},{"steps":5850,"mood":"stanco","moodName":"Stanca","says":["uff"]}]}""",
        )
        assertEquals(null, o.after(3999))
        assertEquals("orgoglioso", o.after(4000)?.mood)
        assertEquals("stanco", o.after(9000)?.mood)
        assertEquals("ciao", Voice.hello(o, 0, false))
        assertTrue((1..40).map { Voice.hello(o, 6000, false) }.toSet() == setOf("ciao", "uff"))
        assertEquals("basta", Voice.care(o, water = false, counted = false))
        assertTrue(Voice.hello(null, 0, false).isNotBlank() && Voice.care(null, true, true).isNotBlank())
    }

    @Test
    fun `chiave del disegno e codice di abbinamento`() {
        val c = Creature("a1", "Peggy", stage = 3, form = Form("Padrone di casa"), mood = "felice", wear = "ombrello")
        assertEquals("a1-3-normale-Padrone-di-casa-ombrello-felice", c.artKey(c.mood, false))
        assertEquals(c.artKey("triste", true), c.artKey("felice", true))
        assertTrue(isNight(23) && isNight(3) && !isNight(12))
        assertTrue(isPairingCode("012345") && !isPairingCode("12345") && !isPairingCode("12a456"))
    }
}
