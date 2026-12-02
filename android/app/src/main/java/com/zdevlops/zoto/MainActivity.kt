package com.zdevlops.zoto

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.speech.tts.TextToSpeech
import android.util.Log
import android.view.View
import android.view.WindowInsetsController
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.addCallback
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.WebViewAssetLoader
import com.google.android.gms.auth.api.signin.GoogleSignIn
import com.google.android.gms.auth.api.signin.GoogleSignInOptions
import com.google.android.gms.common.api.ApiException
import org.json.JSONObject
import java.util.Locale

class MainActivity : AppCompatActivity() {

    private lateinit var web: WebView
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private lateinit var googleLauncher: ActivityResultLauncher<Intent>

    private val assetLoader by lazy {
        WebViewAssetLoader.Builder()
            .addPathHandler(
                "/assets/",
                WebViewAssetLoader.AssetsPathHandler(this)
            )
            .build()
    }

    private val baseUrl = "https://appassets.androidplatform.net/assets/www/index.html"

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setupWindow()

        web = WebView(this)
        setContentView(web)

        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mediaPlaybackRequiresUserGesture = false
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
            userAgentString = "$userAgentString ZOTO/${BuildConfig.VERSION_NAME}"
        }

        web.addJavascriptInterface(Bridge(this), "ZotoNative")

        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? = assetLoader.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val url = request.url
                if (url.host == "appassets.androidplatform.net") return false
                startActivity(Intent(Intent.ACTION_VIEW, url))
                return true
            }
        }

        web.webChromeClient = android.webkit.WebChromeClient()

        googleLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            try {
                val task = GoogleSignIn.getSignedInAccountFromIntent(result.data)
                val account = task.getResult(ApiException::class.java)
                val payload = JSONObject()
                    .put("name", account?.displayName ?: "")
                    .put("email", account?.email ?: "")
                    .put("picture", account?.photoUrl?.toString() ?: "")
                    .put("sub", account?.id ?: "")
                deliverAuth(payload)
            } catch (e: Exception) {
                val payload = JSONObject().put("error", "Login Google dibatalkan atau gagal: ${e.message}")
                deliverAuth(payload)
            }
        }

        tts = TextToSpeech(this) { status ->
            ttsReady = status == TextToSpeech.SUCCESS
            if (ttsReady) tts?.language = Locale("id", "ID")
        }

        onBackPressedDispatcher.addCallback(this) { handleBack() }

        web.loadUrl(baseUrl)
    }

    private fun setupWindow() {
        window.statusBarColor = 0xFF07070B.toInt()
        window.navigationBarColor = 0xFF07070B.toInt()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.insetsController?.setSystemBarsAppearance(
                0,
                WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or
                    WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
            )
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility =
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR.inv()
        }
    }

    private fun deliverAuth(payload: JSONObject) {
        // Bungkus sebagai objek JS literal supaya payload selalu bisa diparse.
        val js = "window.ZotoAuth && window.ZotoAuth(${payload.toString()});"
        runOnUiThread { web.evaluateJavascript(js, null) }
    }

    private fun handleBack() {
        web.evaluateJavascript(
            "(function(){try{return !!(window.__zotoBack && window.__zotoBack())}catch(e){return false}})()"
        ) { handled ->
            if (handled != "true") finish()
        }
    }

    override fun onDestroy() {
        tts?.stop()
        tts?.shutdown()
        web.destroy()
        super.onDestroy()
    }

    inner class Bridge(private val ctx: Context) {
        @JavascriptInterface
        fun platform(): String = "android-${Build.VERSION.SDK_INT} · ${Build.SUPPORTED_ABIS.firstOrNull() ?: "?"}"

        @JavascriptInterface
        fun nativeVersion(): String = Zoto.version()

        @JavascriptInterface
        fun loadSettings(): String = SecretStore.load(ctx) ?: ""

        @JavascriptInterface
        fun saveSettings(json: String): Boolean = SecretStore.save(ctx, json)

        @JavascriptInterface
        fun planChain(agentsJson: String, message: String): String = Zoto.planChain(agentsJson, message)

        @JavascriptInterface
        fun speak(text: String) {
            runOnUiThread {
                if (ttsReady) tts?.speak(text.take(3500), TextToSpeech.QUEUE_FLUSH, null, "zoto")
            }
        }

        @JavascriptInterface
        fun signInGoogle(clientId: String) {
            runOnUiThread {
                try {
                    // requestIdToken hanya valid untuk Client ID tipe "Web application".
                    // Kalau yang ditempel Client ID Android, jangan minta idToken
                    // (kalau dipaksa, Google membalas DEVELOPER_ERROR / kode 10).
                    val builder = GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                        .requestEmail()
                    if (clientId.isNotBlank()) builder.requestIdToken(clientId)
                    val opts = builder.build()
                    val client = GoogleSignIn.getClient(this@MainActivity, opts)
                    client.signOut().addOnCompleteListener {
                        googleLauncher.launch(client.signInIntent)
                    }
                } catch (t: Throwable) {
                    Log.w("ZotoBridge", "signIn", t)
                    deliverAuth(JSONObject().put("error", "Gagal memulai login Google: ${t.message}"))
                }
            }
        }

        @JavascriptInterface
        fun openUrl(url: String) {
            runOnUiThread {
                runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
            }
        }

        @JavascriptInterface
        fun vibrate(ms: Int) {
            runOnUiThread {
                val v = getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator ?: return@runOnUiThread
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    v.vibrate(VibrationEffect.createOneShot(ms.toLong().coerceAtLeast(5), VibrationEffect.DEFAULT_AMPLITUDE))
                } else {
                    @Suppress("DEPRECATION")
                    v.vibrate(ms.toLong())
                }
            }
        }
    }
}
