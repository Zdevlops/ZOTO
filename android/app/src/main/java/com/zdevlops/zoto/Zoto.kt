package com.zdevlops.zoto

/** JNI bridge ke rust_core (libzoto_core.so). Semua fungsi punya fallback JS. */
object Zoto {
    @Volatile
    private var loaded = false
    @Volatile
    var loadError: String? = null
        private set

    init {
        try {
            System.loadLibrary("zoto_core")
            loaded = true
        } catch (t: Throwable) {
            loadError = t.message ?: t.javaClass.simpleName
        }
    }

    val isLoaded: Boolean get() = loaded

    external fun nativeVersion(): String
    external fun nativePlanChain(agentsJson: String, text: String): String
    external fun nativeSeal(plain: String, keyB64: String): String
    external fun nativeOpen(blob: String, keyB64: String): String
    external fun nativeNewKey(): String
    external fun nativeSelfTest(): Boolean

    fun version(): String = if (loaded) runCatching { nativeVersion() }.getOrDefault("?") else "js"

    fun planChain(agentsJson: String, text: String): String {
        if (!loaded) return ""
        return runCatching { nativePlanChain(agentsJson, text) }.getOrDefault("")
    }

    fun seal(plain: String, keyB64: String): String? {
        if (!loaded) return null
        val out = runCatching { nativeSeal(plain, keyB64) }.getOrNull() ?: return null
        return if (out.startsWith("ERR:")) null else out
    }

    fun open(blob: String, keyB64: String): String? {
        if (!loaded) return null
        val out = runCatching { nativeOpen(blob, keyB64) }.getOrNull() ?: return null
        return if (out.startsWith("ERR:")) null else out
    }

    fun newKey(): String? {
        if (!loaded) return null
        return runCatching { nativeNewKey() }.getOrNull()
    }
}
