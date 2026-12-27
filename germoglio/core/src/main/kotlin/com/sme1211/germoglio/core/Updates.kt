package com.sme1211.germoglio.core

import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import java.net.URI
import java.security.MessageDigest

/** Il foglio degli aggiornamenti pubblicato accanto all'app. */
@Serializable
data class Updates(val app: AppUpdate? = null)

@Serializable
data class AppUpdate(val codice: Int, val nome: String, val url: String, val sha256: String, val novita: List<String> = emptyList())

object Safe {
    private val NAME = Regex("""(?:comune/)?[a-z0-9-]+\.[a-z0-9]+""")

    /** Un file del gioco: solo nomi semplici, così un pacchetto non può scrivere altrove. */
    fun file(path: String): Boolean = NAME.matches(path)

    private val RELEASE = Regex("""download/v\d+(?:\.\d+)*/[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*""")

    /** Le versioni nuove si scaricano solo dalla pagina di Germoglio, una cartella per versione. */
    fun download(url: String, base: String): Boolean = url.startsWith(base) && RELEASE.matches(url.removePrefix(base))

    fun sha256(bytes: ByteArray): String = MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }

    /**
     * L'indirizzo del server, ripulito; null se non va bene. In chiaro (http) solo verso la rete di casa:
     * fuori, il lucchetto di https è obbligatorio.
     */
    fun home(text: String): String? {
        val full = if ("://" in text) text.trim() else "http://${text.trim()}"
        val uri = runCatching { URI(full) }.getOrNull() ?: return null
        val host = uri.host?.lowercase() ?: return null
        if (uri.userInfo != null || uri.path !in setOf("", "/") || uri.query != null || uri.fragment != null) return null
        val port = if (uri.port == -1) "" else ":${uri.port}"
        return when (uri.scheme?.lowercase()) {
            "https" -> "https://$host$port"
            "http" -> if (local(host)) "http://$host$port" else null
            else -> null
        }
    }

    private fun local(host: String): Boolean {
        if (host == "localhost" || '.' !in host || host.endsWith(".local") || host.endsWith(".fritz.box") || host.endsWith(".lan")) return true
        val p = host.split('.').map { it.toIntOrNull() ?: return false }
        return p.size == 4 && p.all { it in 0..255 } && (p[0] == 10 || p[0] == 127 || (p[0] == 192 && p[1] == 168) || (p[0] == 172 && p[1] in 16..31))
    }

    /** La strada da fuori casa, come la dà il server. Null se manca o non va bene. */
    fun outside(body: String): Outside? {
        val f = try { (GermoglioJson.parseToJsonElement(body) as? JsonObject)?.get("fuori")?.let { GermoglioJson.decodeFromJsonElement(Outside.serializer(), it) } }
            catch (_: SerializationException) { null } catch (_: IllegalArgumentException) { null } ?: return null
        val good = f.url.startsWith("https://") && home(f.url) == f.url && ID.matches(f.id) && KEY.matches(f.segreto) && SERVER.matches(f.casa)
        return if (good) f else null
    }

    private val ID = Regex("""[0-9a-f]{32}\.access""")
    /** Cloudflare ne ha cambiato la forma nell'agosto 2026: basta che stia in un'intestazione. */
    private val KEY = Regex("[A-Za-z0-9_-]{32,128}")
    private val SERVER = Regex("[0-9a-f]{24}")

    /** Separa il token dalla risposta di accesso: resta nella parte Android, la pagina non lo vede mai. */
    fun splitToken(body: String): Pair<String?, String> {
        val o = try { GermoglioJson.parseToJsonElement(body).jsonObject } catch (_: SerializationException) { return null to body } catch (_: IllegalArgumentException) { return null to body }
        val token = (o["token"] as? kotlinx.serialization.json.JsonPrimitive)?.takeIf { it.isString }?.content ?: return null to body
        return token to JsonObject(o - "token").toString()
    }
}

/** Il giardino da fuori casa: indirizzo pubblico, chiave della porta di Cloudflare e nome del server che ci deve rispondere. */
@kotlinx.serialization.Serializable
data class Outside(val url: String, val id: String, val segreto: String, val casa: String)

/**
 * Casa o fuori? Prima di mandare la propria chiave si guarda chi risponde all'indirizzo di casa: in una rete d'altri
 * lo stesso numero è un altro apparecchio. La scelta vale un minuto. [probe] dà il nome del server che risponde, o null.
 */
class Road(private val now: () -> Long = System::currentTimeMillis, private val probe: (String) -> String?) {
    private var at = 0L

    /** "casa", "fuori" o vuoto finché non si è guardato. */
    @Volatile var via = ""
        private set

    @Synchronized fun away(home: String, outside: Outside): Boolean {
        if (via.isEmpty() || now() - at >= 60_000) {
            via = if (probe(home) == outside.casa) "casa" else "fuori"
            at = now()
        }
        return via == "fuori"
    }

    fun forget() { via = "" }
}
