# ZOTO

Ruang Meeting multi-model. Satu ruang, banyak model AI — tag satu, hasilnya dioper otomatis ke model berikutnya.

```
@model-1 cari ide, kirim ke @model-2
@model-2 bikin voice over, kirim ke @model-3
@model-3 bikin video, kirim ke @model-5
@model-5 rakit semuanya
```

APK dibangun otomatis oleh GitHub Actions. Tidak perlu Android Studio.

## Stack

| Bagian | Teknologi |
| --- | --- |
| UI | React 18 + TypeScript + Tailwind CSS |
| Core engine | Rust (`rust_core`) — planner rantai + AES-256-GCM |
| Shell Android | WebView + Kotlin + JNI |
| Build | GitHub Actions (cargo-ndk + Gradle) |

Rust dipakai untuk dua hal yang memang lebih baik di Rust: **planner rantai** (parsing `@handle`
jadi urutan langkah) dan **enkripsi secrets** (AES-256-GCM, kunci disimpan di Android Keystore).

## Alur kerja

1. Kirim pesan dari Composer.
2. Planner (Rust, fallback JS) memecah pesan jadi daftar langkah berdasarkan urutan `@handle`.
3. Tiap model dipanggil berurutan lewat provider pihak ketiga (OpenAI-compatible).
4. Hasil model sebelumnya disisipkan ke prompt model berikutnya sebagai konteks.
5. Semua balasan tampil di ruang meeting.

Tanpa tag `@` → pesan dikirim ke semua model aktif (broadcast).

## Setting → Secret Settings

Tiga kolom, tersimpan di perangkat dan terenkripsi:

| Kolom | Fungsi |
| --- | --- |
| **API Key** | Kunci provider AI (`sk-…`) |
| **Base URL** | Endpoint provider, mis. `https://api.deepseek.com/v1` |
| **Token GitHub** | Ekspor transkrip rapat ke GitHub Gist (scope `gist`) |

Base URL menerima bentuk `https://host`, `https://host/v1`, `https://host/api/v1`, atau URL
`/chat/completions` lengkap — semuanya dinormalkan otomatis.

Model bisa punya API key / base URL sendiri lewat **Setting → Model → Override provider**.

## Google Sign-In

1. Buat OAuth Client ID di Google Cloud Console.
   - Package name: `com.zdevlops.zoto`
   - SHA-1 keystore: `A7:1E:5F:4C:EE:2F:0B:D3:B8:E0:59:BE:3B:93:F1:DB:C8:8E:77:A0`
2. Tempel Client ID di **Setting → Akun → Google Client ID**.

Kolom Client ID **opsional**:

| Client ID | Perilaku |
| --- | --- |
| Kosong | Login Google tanpa idToken (cukup nama/email/foto). Cocok untuk pemakaian pribadi. |
| Client ID **Web application** | Login + idToken (paling lengkap). |
| Client ID **Android** | Google menolak `requestIdToken`; ZOTO otomatis fallback ke login tanpa idToken. |

Login butuh akun Google yang sudah aktif di perangkat (Play Services). Kalau gagal, pakai
**Lanjut tanpa akun (lokal)**.

> SHA-1 di atas milik keystore repo (`android/keystore/zoto.p12`, password `zoto123`).
> Kalau keystore diganti, daftarkan ulang SHA-1 yang baru.

## Build

### Otomatis (GitHub Actions)

Push ke `main` → workflow **Build ZOTO APK** menjalankan:

1. `cargo test` untuk `rust_core`
2. `cargo ndk` build `libzoto_core.so` untuk arm64-v8a, armeabi-v7a, x86_64
3. `npm ci && npm run build`
4. `gradle assembleRelease`

APK tersedia di tab **Actions → Build ZOTO APK → Artifacts**.
Push tag `v*` juga menerbitkan GitHub Release.

### Lokal

```bash
# UI saja (browser)
npm install
npm run dev

# Core engine
cd rust_core && cargo test
```

Build APK lokal butuh Android SDK + NDK + `cargo-ndk`; CI sudah menyiapkannya.

## Struktur

```
src/                    UI React + Tailwind
  lib/chain.ts          planner rantai (fallback JS)
  lib/providers.ts      klien OpenAI-compatible
  lib/github.ts         ekspor Gist
  lib/bridge.ts         jembatan ke native
rust_core/src/lib.rs    planner + crypto + JNI
android/                shell WebView (Kotlin)
.github/workflows/      CI build APK
```

## Catatan keamanan

- Secrets tidak pernah dikirim ke server ZOTO — hanya langsung ke provider yang bos tentukan.
- Di APK: Rust AES-256-GCM → kunci dibungkus Android Keystore → fallback Keystore AES/GCM.
- `allowBackup=false` supaya data tidak ikut cloud backup.
- Token GitHub sebaiknya pakai fine-grained token dengan scope `gist` saja.

## Lisensi

MIT.
