package com.sme1211.germoglio.core

import kotlin.random.Random

/** Sceglie tra le frasi preparate dal server; le poche qui servono solo prima del primo collegamento. */
object Voice {
    fun hello(outing: Outing?, steps: Int, night: Boolean, random: Random = Random): String {
        if (night) return pick(outing?.night, listOf("Zzz..."), random)
        val walking = outing?.after(steps)?.says.orEmpty()
        return pick(if (walking.isNotEmpty() && random.nextFloat() < 0.65f) walking else outing?.says, listOf("Eccomi!", "Andiamo?"), random)
    }

    fun care(outing: Outing?, water: Boolean, counted: Boolean, random: Random = Random): String = when {
        water && counted -> pick(outing?.water, listOf("Che fresca!"), random)
        water -> pick(outing?.tooMuchWater, listOf("Blub"), random)
        counted -> pick(outing?.pets, listOf("Prrr"), random)
        else -> pick(outing?.tooManyPets, listOf("Quante coccole!"), random)
    }

    fun game(outing: Outing?, random: Random = Random): String = pick(outing?.games, listOf("Ancora una!"), random)

    private fun pick(list: List<String>?, spare: List<String>, random: Random) = (list?.takeIf { it.isNotEmpty() } ?: spare).random(random)
}

fun isNight(hour: Int): Boolean = hour >= 22 || hour < 7
