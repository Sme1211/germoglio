package com.sme1211.germoglio.core

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/** Quello che il server racconta di un Germoglio. I campi in più si ignorano: il server può crescere. */
@Serializable
data class Creature(
    val id: String,
    val name: String,
    val sex: String = "",
    val character: String = "",
    /** Carattere già al maschile o al femminile. */
    val characterName: String = "",
    val stage: Int = 0,
    /** "Esploratrice" da adulta, altrimenti "Seme", "Germoglio", "Arbusto". */
    val kind: String = "",
    val form: Form? = null,
    val look: String = "normale",
    val mood: String = CALM,
    val moodName: String = "",
    /** Accessorio per il meteo: ombrello, cappello, occhiali o niente. */
    val wear: String? = null,
    val points: Int = 0,
    val progress: Float = 0f,
    val hint: String? = null,
    val place: Place = Place(GARDEN, ""),
    val today: Today = Today(),
    val sum: Sum = Sum(),
) {
    val inGarden: Boolean get() = place.id == GARDEN

    /** Cambia solo quando va riscaricato il disegno. Vale anche come nome di file. */
    fun artKey(mood: String, asleep: Boolean): String =
        listOf(id, stage, look, form?.name, wear, if (asleep) "notte" else mood).joinToString("-").map { if (it.isLetterOrDigit()) it else '-' }.joinToString("")

    companion object {
        const val GARDEN = "giardino"
        const val CALM = "sereno"
    }
}

/**
 * Le frasi e le reazioni del compagno, preparate dal server secondo la sua indole:
 * così fuori casa resta se stesso anche senza rete.
 */
@Serializable
data class Outing(
    val id: String,
    val says: List<String> = emptyList(),
    val water: List<String> = emptyList(),
    val pets: List<String> = emptyList(),
    val tooMuchWater: List<String> = emptyList(),
    val tooManyPets: List<String> = emptyList(),
    val night: List<String> = emptyList(),
    /** Dopo una partita. */
    val games: List<String> = emptyList(),
    /** Come cambia umore camminando, dal numero di passi più basso al più alto. */
    val walk: List<WalkMood> = emptyList(),
) {
    fun after(steps: Int): WalkMood? = walk.lastOrNull { steps >= it.steps }
}

@Serializable
data class WalkMood(val steps: Int, val mood: String, val moodName: String = "", val says: List<String> = emptyList())

@Serializable
data class Form(val name: String)

@Serializable
data class Place(val id: String, val name: String = "")

@Serializable
data class Sum(val steps: Double = 0.0)

/** Cure ancora utili oggi, secondo il server. */
@Serializable
data class Today(val water: Int = CARE_WATER, val pets: Int = CARE_PETS, val games: Int = GAMES_A_DAY)

@Serializable
data class Snapshot(/** Chi è l'orologio in questo giardino: lo dice il telefono, che può cambiare profilo. */ val io: String? = null, val now: Long = 0, val creatures: List<Creature> = emptyList(), val records: Map<String, Best> = emptyMap())

/** Il record di un minigioco, con il Germoglio che l'ha fatto. */
@Serializable
data class Best(val points: Int = 0, val who: String? = null)

@Serializable
data class Paired(val id: String, val token: String)

@Serializable
data class ServerError(val errore: String = "")

const val CARE_WATER = 2
const val CARE_PETS = 3

val GermoglioJson = Json { ignoreUnknownKeys = true; encodeDefaults = true }

/** Codice a sei cifre: accetta solo numeri. */
fun isPairingCode(text: String): Boolean = text.length == 6 && text.all { it in '0'..'9' }
