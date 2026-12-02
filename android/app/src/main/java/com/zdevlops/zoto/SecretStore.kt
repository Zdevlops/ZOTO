package com.zdevlops.zoto

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import android.util.Log
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Menyimpan settings JSON terenkripsi.
 * Lapisan 1: Rust AES-256-GCM (libzoto_core) + kunci di Android Keystore.
 * Lapisan 2 (fallback): Android Keystore AES/GCM langsung.
 * Lapisan 3 (fallback terakhir): SharedPreferences biasa, ditandai "plain:".
 */
object SecretStore {
    private const val PREFS = "zoto_secure"
    private const val K = "settings"
    private const val KEY_ALIAS = "zoto_master_v1"
    private const val TAG = "ZotoSecret"

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    private fun keyStore(): KeyStore =
        KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

    private fun masterKey(): SecretKey? {
        val ks = try { keyStore() } catch (t: Throwable) {
            Log.w(TAG, "keystore unavailable", t); return null
        }
        (ks.getEntry(KEY_ALIAS, null) as? KeyStore.SecretKeyEntry)?.let { return it.secretKey }
        return try {
            val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
            gen.init(
                KeyGenParameterSpec.Builder(
                    KEY_ALIAS,
                    KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
                )
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256)
                    .build()
            )
            gen.generateKey()
        } catch (t: Throwable) {
            Log.w(TAG, "keygen failed", t); null
        }
    }

    /** Kunci AES 32 byte mentah — untuk Rust. Disimpan sebagai ciphertext Keystore. */
    private fun rustKey(ctx: Context): String? {
        val existing = prefs(ctx).getString("rk", null)
        val mk = masterKey() ?: return null
        if (existing != null) {
            return runCatching {
                val raw = Base64.decode(existing, Base64.NO_WRAP)
                val iv = raw.copyOfRange(0, 12)
                val ct = raw.copyOfRange(12, raw.size)
                val c = Cipher.getInstance("AES/GCM/NoPadding")
                c.init(Cipher.DECRYPT_MODE, mk, GCMParameterSpec(128, iv))
                String(c.doFinal(ct), Charsets.UTF_8)
            }.getOrNull()
        }
        val fresh = Zoto.newKey() ?: return null
        return runCatching {
            val c = Cipher.getInstance("AES/GCM/NoPadding")
            c.init(Cipher.ENCRYPT_MODE, mk)
            val blob = c.iv + c.doFinal(fresh.toByteArray(Charsets.UTF_8))
            prefs(ctx).edit().putString("rk", Base64.encodeToString(blob, Base64.NO_WRAP)).apply()
            fresh
        }.getOrNull()
    }

    fun save(ctx: Context, json: String): Boolean {
        rustKey(ctx)?.let { k ->
            Zoto.seal(json, k)?.let { blob ->
                prefs(ctx).edit().putString(K, "rust:$blob").commit()
                return true
            }
        }
        val mk = masterKey()
        if (mk != null) {
            runCatching {
                val c = Cipher.getInstance("AES/GCM/NoPadding")
                c.init(Cipher.ENCRYPT_MODE, mk)
                val blob = c.iv + c.doFinal(json.toByteArray(Charsets.UTF_8))
                prefs(ctx).edit()
                    .putString(K, "ks:" + Base64.encodeToString(blob, Base64.NO_WRAP))
                    .commit()
                return true
            }.onFailure { Log.w(TAG, "keystore seal failed", it) }
        }
        prefs(ctx).edit().putString(K, "plain:$json").commit()
        return false
    }

    fun load(ctx: Context): String? {
        val v = prefs(ctx).getString(K, null) ?: return null
        return try {
            when {
                v.startsWith("rust:") -> {
                    val k = rustKey(ctx) ?: return null
                    Zoto.open(v.removePrefix("rust:"), k)
                }
                v.startsWith("ks:") -> {
                    val mk = masterKey() ?: return null
                    val raw = Base64.decode(v.removePrefix("ks:"), Base64.NO_WRAP)
                    val c = Cipher.getInstance("AES/GCM/NoPadding")
                    c.init(Cipher.DECRYPT_MODE, mk, GCMParameterSpec(128, raw.copyOfRange(0, 12)))
                    String(c.doFinal(raw.copyOfRange(12, raw.size)), Charsets.UTF_8)
                }
                v.startsWith("plain:") -> v.removePrefix("plain:")
                else -> null
            }
        } catch (t: Throwable) {
            Log.w(TAG, "load failed", t)
            null
        }
    }
}
