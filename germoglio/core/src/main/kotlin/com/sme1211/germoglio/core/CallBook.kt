package com.sme1211.germoglio.core

import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.long
import java.util.Locale

@Serializable
data class CallButton(val k: String, val t: String)

/** Un Germoglio che chiama ad app chiusa: lo prepara giochi-server/app/richiami.js. Dopo [fino] non ha più senso. */
@Serializable
data class Call(
    val id: String,
    val at: Long = 0,
    val fino: Long = 0,
    val tipo: String = "",
    val chi: List<String> = emptyList(),
    val titolo: String = "",
    val testo: String = "",
    val azioni: List<CallButton> = emptyList(),
    /** Il nome di un ritratto già consegnato; vuoto se non c'è. */
    val ritratto: String = "",
)

/** Quello che la pagina risponde a un tasto: un avviso nuovo, oppure un errore. */
@Serializable
data class CallReply(val titolo: String = "", val testo: String = "", val azioni: List<CallButton> = emptyList(), val ritratto: String = "", val errore: String = "")

/** Una domanda alla pagina, dal tasto di un avviso. */
@Serializable
data class CallAsk(val azione: String, val tipo: String, val chi: List<String>)

/** Il piano degli avvisi dei Germogli e quello che si vede adesso: uno solo alla volta. */
@Serializable
data class CallBook(val calls: List<Call> = emptyList(), val shown: Call? = null) {
    fun replace(new: List<Call>) = copy(calls = new.take(MAX).sortedBy { it.at })

    /** L'ultimo che vale ancora; quelli passati a telefono spento si saltano, non arrivano tutti insieme. */
    fun due(now: Long): Pair<CallBook, Call?> = copy(calls = calls.filter { it.at > now }) to calls.lastOrNull { it.at <= now && it.fino > now }

    fun next(): Long? = calls.minOfOrNull { it.at }

    /** L'avviso dopo una risposta: stessi Germogli, parole e tasti nuovi. */
    fun answered(id: String, reply: CallReply): CallBook {
        val was = shown?.takeIf { it.id == id } ?: return this
        return copy(shown = was.copy(titolo = reply.titolo, testo = reply.testo, azioni = reply.azioni, ritratto = reply.ritratto.ifEmpty { was.ritratto }))
    }

    private companion object { const val MAX = 60 }
}

/** Le previsioni di Open-Meteo: qui solo l'indirizzo e quello che serve al telefono. Il resto lo legge comune/previsioni.js. */
object Forecast {
    /** Un decimo di grado è una decina di chilometri: per il tempo basta, e non dice dove abita nessuno. */
    fun round(x: Double) = Math.round(x * 10) / 10.0

    fun path(lat: Double, lon: Double) = "/v1/forecast?latitude=${number(lat)}&longitude=${number(lon)}" +
        "&current=temperature_2m,weather_code,wind_speed_10m,is_day&hourly=temperature_2m,weather_code,wind_speed_10m" +
        "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=7&timezone=auto&timeformat=unixtime"
    private fun number(x: Double) = String.format(Locale.ROOT, "%.1f", x)

    /** Le ore di temporale fra [from] e [to]: se non cambiano, gli avvisi già preparati vanno ancora bene. Null se il testo non è una previsione. */
    fun storms(text: String, from: Long, to: Long): List<Long>? = try {
        val hourly = GermoglioJson.parseToJsonElement(text).jsonObject["hourly"]!!.jsonObject
        val codes: JsonArray = hourly["weather_code"]!!.jsonArray
        hourly["time"]!!.jsonArray.mapIndexedNotNull { i, t -> (t.jsonPrimitive.long * 1000).takeIf { it in from..to && (codes[i].jsonPrimitive.content.toDoubleOrNull() ?: 0.0) >= 95 } }
    } catch (_: SerializationException) { null } catch (_: IllegalArgumentException) { null } catch (_: NullPointerException) { null } catch (_: IndexOutOfBoundsException) { null }
}
