package com.sme1211.germoglio.core

import kotlinx.serialization.encodeToString
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class CallTest {
    private fun call(id: String, at: Long, fino: Long) = Call(id, at, fino, "fame", listOf("t"), "Timo ha fame", "Hai un frutto?", listOf(CallButton("cibo", "Dagli da mangiare")), "timo-felice")

    @Test
    fun `uno alla volta, e quelli passati non arrivano insieme`() {
        val book = CallBook().replace(listOf(call("b", 200, 300), call("a", 100, 150), call("c", 500, 600)))
        assertEquals(100, book.next())
        val (after, now) = book.due(250); assertEquals("b", now?.id); assertEquals(500, after.next())
        assertNull(book.due(450).second, "troppo tardi per tutti e due"); assertNull(book.due(50).second)
        assertEquals(book, GermoglioJson.decodeFromString<CallBook>(GermoglioJson.encodeToString(book)))
    }

    @Test
    fun `la risposta cambia le parole, non il Germoglio`() {
        val book = CallBook(shown = call("a", 1, 2)); val reply = GermoglioJson.decodeFromString<CallReply>("""{"titolo":"Timo è contento","testo":"Buono","azioni":[{"k":"carezza","t":"Coccola"}],"ritratto":""}""")
        val next = book.answered("a", reply).shown!!; assertEquals(listOf("t"), next.chi); assertEquals("Timo è contento", next.titolo); assertEquals("timo-felice", next.ritratto); assertEquals("carezza", next.azioni.single().k)
        assertEquals(book, book.answered("z", reply), "nel frattempo ha chiamato un altro")
    }

    @Test
    fun `previsioni`() {
        val path = Forecast.path(41.8967, -12.4822); assertTrue(path.startsWith("/v1/forecast?latitude=41.9&longitude=-12.5&"), path); assertEquals(41.9, Forecast.round(41.8967))
        val text = """{"hourly":{"time":[100,200,300,400],"weather_code":[95,3,null,96]}}"""
        assertEquals(listOf(100_000L, 400_000L), Forecast.storms(text, 0, 500_000)); assertEquals(listOf(400_000L), Forecast.storms(text, 150_000, 500_000))
        for (no in listOf("", "{}", "[]", """{"hourly":{"time":[1]}}""", """{"hourly":{"time":[1,2],"weather_code":[95]}}""")) assertNull(Forecast.storms(no, 0, 9_000), no)
    }
}
