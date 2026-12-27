package com.sme1211.germoglio.telefono

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.core.content.edit
import java.security.GeneralSecurityException
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * La strada per raggiungere il proprio server da fuori casa: cifrata con una chiave che vive nella cassaforte del telefono
 * (Android Keystore) e non ne può uscire. La pagina li scrive una volta e non li può rileggere.
 */
class Secrets(context: Context) {
    private val store = context.applicationContext.getSharedPreferences("segreti", Context.MODE_PRIVATE)

    fun has(name: String) = store.contains(name)

    fun set(name: String, value: String): Boolean {
        if (value.isEmpty()) { store.edit { remove(name) }; return true }
        return try {
            val cipher = Cipher.getInstance(MODE).apply { init(Cipher.ENCRYPT_MODE, key()) }
            val sealed = cipher.iv + cipher.doFinal(value.encodeToByteArray())
            store.edit { putString(name, Base64.encodeToString(sealed, Base64.NO_WRAP)) }
            true
        } catch (_: GeneralSecurityException) { false }
    }

    fun get(name: String): String? {
        val sealed = Base64.decode(store.getString(name, null) ?: return null, Base64.NO_WRAP)
        return try {
            val cipher = Cipher.getInstance(MODE).apply { init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, sealed, 0, IV)) }
            cipher.doFinal(sealed, IV, sealed.size - IV).decodeToString()
        } catch (_: GeneralSecurityException) { null }
    }

    private fun key(): SecretKey {
        val vault = KeyStore.getInstance(VAULT).apply { load(null) }
        (vault.getKey(ALIAS, null) as? SecretKey)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, VAULT).apply {
            init(KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
        }.generateKey()
    }

    private companion object {
        const val VAULT = "AndroidKeyStore"
        const val ALIAS = "germoglio-segreti"
        const val MODE = "AES/GCM/NoPadding"
        const val IV = 12
    }
}
