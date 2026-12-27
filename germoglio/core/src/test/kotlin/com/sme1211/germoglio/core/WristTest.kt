package com.sme1211.germoglio.core

import kotlin.random.Random
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

class WristTest {
    @Test
    fun `una domanda arriva com'è partita`() {
        val ask = WristAsk("GET", "/api/germogli/0a1b2c/disegno?umore=felice&addosso=&sonno=0")
        assertEquals(ask, WristMail.ask(WristMail.pack(ask)!!))
        val reply = WristReply(200, "perché l'aria è blu")
        assertEquals(reply, WristMail.reply(WristMail.pack(reply)))
    }

    @Test
    fun `si accettano solo domande della casa`() {
        for (bad in listOf(WristAsk("DELETE", "/api/stato"), WristAsk("GET", "https://altrove/api/stato"), WristAsk("GET", "/altro"), WristAsk("GET", "/api/stato'); alert('x")))
            assertNull(WristMail.ask(WristMail.pack(bad)!!), bad.p)
        assertNull(WristMail.ask("non compresso".encodeToByteArray()))
    }

    @Test
    fun `quello che non sta nel Bluetooth si dice, non si perde in silenzio`() {
        val noise = Random(1).nextBytes(300_000).joinToString("") { "%02x".format(it) }
        assertNull(WristMail.pack(WristAsk("POST", "/api/ritorno", noise)))
        assertEquals(413, assertNotNull(WristMail.reply(WristMail.pack(WristReply(200, noise)))).s)
        // Venti Germogli e un disegno sono testo ripetitivo: compressi ci stanno larghi.
        assertTrue(WristMail.pack(WristReply(200, "<path d='M10 20'/>".repeat(20_000))).size < WristMail.MAX_BYTES)
    }
}
