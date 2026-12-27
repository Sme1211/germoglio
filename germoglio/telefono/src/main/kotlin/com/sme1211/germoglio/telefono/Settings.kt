package com.sme1211.germoglio.telefono

import android.content.Context
import androidx.core.content.edit
import com.sme1211.germoglio.core.Safe

/** Quello che la pagina non deve leggere (il token) o che decide solo Android. */
class Settings(context: Context) {
    private val store = context.applicationContext.getSharedPreferences("android", Context.MODE_PRIVATE)

    var token: String?
        get() = store.getString("token", null)
        set(value) = store.edit { if (value == null) remove("token") else putString("token", value) }

    /** L'indirizzo del server di casa, vuoto finché non lo scrive il proprietario. */
    var home: String
        get() = store.getString("casa", null) ?: ""
        private set(value) = store.edit { putString("casa", value) }

    fun changeHome(text: String): Boolean {
        home = Safe.home(text) ?: return false
        return true
    }
}
