package com.sme1211.germoglio.telefono

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Color
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import java.io.ByteArrayInputStream

/** Come si apre una pagina del gioco, che si veda o no: file dell'app, niente rete, il ponte "Nativo". */
object GamePage {
    private const val HOST = "appassets.androidplatform.net" // nome riservato da Google alle pagine dentro le app
    const val HOME = "https://$HOST/"
    private const val CREDITS = "open-meteo.com"
    private val TYPES = mapOf("html" to "text/html", "js" to "text/javascript", "css" to "text/css", "svg" to "image/svg+xml", "json" to "application/json")
    private val HEADERS = mapOf(
        "Cache-Control" to "no-store",
        "Content-Security-Policy" to "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'",
    )

    @SuppressLint("SetJavaScriptEnabled")
    fun prepare(web: WebView, bridge: Bridge, client: WebViewClient) {
        if (BuildConfig.PROVA) WebView.setWebContentsDebuggingEnabled(true)
        web.setBackgroundColor(Color.TRANSPARENT)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.allowFileAccess = false
        web.settings.allowContentAccess = false
        web.settings.setSupportZoom(false)
        web.webViewClient = client
        web.addJavascriptInterface(bridge, "Nativo")
    }

    open class Client(private val game: Game) : WebViewClient() {
        /** Fuori si va solo con un tocco e solo dove serve citare la fonte: le previsioni, che si aprono nel browser. */
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (request.url.scheme == "https" && request.url.host == CREDITS && request.hasGesture()) try { view.context.startActivity(Intent(Intent.ACTION_VIEW, request.url).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: ActivityNotFoundException) { }
            return request.url.host != HOST
        }

        /** Ogni file esce da qui. Un indirizzo che non è del gioco riceve una risposta vuota: niente va in rete. */
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
            val url = request.url
            val path = if (url.path == "/" || url.path.isNullOrEmpty()) "index.html" else url.path!!.removePrefix("/")
            val data = if (url.scheme == "https" && url.host == HOST) game.file(path) else null
            if (data == null) return WebResourceResponse("text/plain", "utf-8", 404, "Non trovato", emptyMap(), ByteArrayInputStream(ByteArray(0)))
            return WebResourceResponse(TYPES[path.substringAfterLast('.')] ?: "application/octet-stream", "utf-8", 200, "OK", HEADERS, data)
        }
    }
}
