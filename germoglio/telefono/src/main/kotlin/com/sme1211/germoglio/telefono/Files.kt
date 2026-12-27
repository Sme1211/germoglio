package com.sme1211.germoglio.telefono

import android.content.Context
import android.util.AtomicFile
import java.io.File
import java.io.IOException

/** I file dell'app. Ogni scrittura è tutta o niente: se il telefono si spegne in mezzo resta quello di prima. */
class Files(context: Context) {
    private val folder = File(context.filesDir, "giardino").apply { mkdirs() }

    fun read(name: String): String = synchronized(LOCK) {
        val file = file(name) ?: return ""
        try { AtomicFile(file).readFully().decodeToString() } catch (_: IOException) { "" }
    }

    fun write(name: String, text: String): Boolean = synchronized(LOCK) {
        val file = AtomicFile(file(name) ?: return false)
        try {
            val out = file.startWrite()
            try {
                out.write(text.encodeToByteArray())
                file.finishWrite(out)
                true
            } catch (_: IOException) {
                file.failWrite(out)
                false
            }
        } catch (_: IOException) {
            false
        }
    }

    private fun file(name: String): File? = if (NAME.matches(name)) File(folder, "$name.json") else null

    private companion object {
        val LOCK = Any()
        val NAME = Regex("[a-z]{1,30}")
    }
}
