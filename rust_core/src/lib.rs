//! ZOTO core: chain planner + AES-256-GCM secret box.
//!
//! Diekspos ke Android lewat JNI (lihat `mod jni_bridge`).
//! Fungsi murni di bawah ini juga dipakai unit test di CI.

use aes_gcm::aead::{Aead, KeyInit};
use aes_gcm::{Aes256Gcm, Key, Nonce};
use base64::engine::general_purpose::STANDARD as B64;
use base64::Engine;
use serde::{Deserialize, Serialize};

pub const VERSION: &str = "0.1.0";
pub const EMPTY_TASK: &str = "Lanjutkan pekerjaan berdasarkan hasil rekan sebelumnya.";

#[derive(Deserialize, Clone)]
struct AgentRef {
    id: String,
    handle: String,
}

#[derive(Serialize)]
struct Step {
    #[serde(rename = "agentId")]
    agent_id: String,
    handle: String,
    task: String,
}

#[derive(Serialize)]
struct Plan {
    mode: &'static str,
    steps: Vec<Step>,
    preamble: String,
}

/// Cari `@handle` (ASCII, case-insensitive) langsung di byte asli teks.
/// Tidak memakai `to_lowercase()` karena itu bisa mengubah panjang byte
/// (mis. karakter Unicode tertentu), yang membuat offset meleset.
fn mentions(text: &str, agents: &[AgentRef]) -> Vec<(usize, usize, String, String)> {
    let bytes = text.as_bytes();
    let mut out = Vec::new();
    let mut i = 0usize;

    while i < bytes.len() {
        if bytes[i] == b'@' {
            let start = i;
            let mut j = i + 1;
            while j < bytes.len() {
                let c = bytes[j];
                if c.is_ascii_alphanumeric() || c == b'_' || c == b'-' {
                    j += 1;
                } else {
                    break;
                }
            }
            if j > i + 1 {
                let token = &bytes[i + 1..j];
                if let Some(a) = agents
                    .iter()
                    .find(|a| a.handle.as_bytes().eq_ignore_ascii_case(token))
                {
                    out.push((start, j, a.id.clone(), a.handle.clone()));
                }
            }
            i = j;
        } else {
            i += 1;
        }
    }
    out
}

/// Buang ekor kalimat penyambung: "cari ide, kirim ke" -> "cari ide".
fn clean_task(raw: &str) -> String {
    let mut t = raw.trim().to_string();
    let connectors = ["kirim", "kirimkan", "lanjut", "lanjutkan", "terus", "teruskan", "pass", "passkan", "forward", "forwardkan", "berikan"];
    for _ in 0..2 {
        let lower = t.to_lowercase();
        let mut cut: Option<usize> = None;
        for c in connectors.iter() {
            let suffix = format!("{c} ke");
            let suffix2 = format!("{c} kepada");
            if lower.ends_with(&suffix) {
                cut = Some(lower.len() - suffix.len());
                break;
            }
            if lower.ends_with(&suffix2) {
                cut = Some(lower.len() - suffix2.len());
                break;
            }
        }
        match cut {
            Some(pos) => {
                // potong pada batas karakter yang aman
                let mut end = 0usize;
                for (idx, ch) in t.char_indices() {
                    if idx >= pos {
                        break;
                    }
                    end = idx + ch.len_utf8();
                }
                t = t[..end]
                    .trim_end_matches(|c: char| c.is_whitespace() || c == ',' || c == ';' || c == '.')
                    .to_string();
            }
            None => break,
        }
    }
    t.trim_start_matches(|c: char| c.is_whitespace() || matches!(c, ',' | ';' | ':' | '-' | '–' | '—'))
        .to_string()
}

fn slice_bytes(s: &str, from: usize, to: usize) -> String {
    let b = s.as_bytes();
    let f = from.min(b.len());
    let t = to.min(b.len());
    String::from_utf8_lossy(&b[f..t]).into_owned()
}

/// Bangun rencana rantai dari teks dan daftar agent.
pub fn plan_chain(agents_json: &str, text: &str) -> Result<String, String> {
    let agents: Vec<AgentRef> =
        serde_json::from_str(agents_json).map_err(|e| format!("agents JSON tidak valid: {e}"))?;

    let hits = mentions(text, &agents);

    let plan = if hits.is_empty() {
        Plan {
            mode: "broadcast",
            preamble: String::new(),
            steps: agents
                .iter()
                .map(|a| Step {
                    agent_id: a.id.clone(),
                    handle: a.handle.clone(),
                    task: if text.trim().is_empty() {
                        EMPTY_TASK.to_string()
                    } else {
                        text.trim().to_string()
                    },
                })
                .collect(),
        }
    } else {
        let preamble = slice_bytes(text, 0, hits[0].0).trim().to_string();
        let mut steps = Vec::with_capacity(hits.len());
        for (idx, (_, end, id, handle)) in hits.iter().enumerate() {
            let next_start = hits.get(idx + 1).map(|h| h.0).unwrap_or(text.len());
            let cleaned = clean_task(&slice_bytes(text, *end, next_start));
            let task = if !cleaned.is_empty() {
                cleaned
            } else if idx == 0 && !preamble.is_empty() {
                preamble.clone()
            } else {
                EMPTY_TASK.to_string()
            };
            steps.push(Step {
                agent_id: id.clone(),
                handle: handle.clone(),
                task,
            });
        }
        Plan { mode: "chain", preamble, steps }
    };

    serde_json::to_string(&plan).map_err(|e| e.to_string())
}

fn key_from(bytes: &[u8]) -> Result<Key<Aes256Gcm>, String> {
    if bytes.len() != 32 {
        return Err(format!("kunci harus 32 byte, dapat {}", bytes.len()));
    }
    Ok(*Key::<Aes256Gcm>::from_slice(bytes))
}

/// Enkripsi plaintext -> base64(nonce(12) || ciphertext).
pub fn seal(plain: &str, key: &[u8]) -> Result<String, String> {
    use rand::RngCore;
    let cipher = Aes256Gcm::new(&key_from(key)?);
    let mut nonce_bytes = [0u8; 12];
    rand::thread_rng().fill_bytes(&mut nonce_bytes);
    let nonce = Nonce::from_slice(&nonce_bytes);
    let ct = cipher
        .encrypt(nonce, plain.as_bytes())
        .map_err(|_| "enkripsi gagal".to_string())?;
    let mut blob = Vec::with_capacity(12 + ct.len());
    blob.extend_from_slice(&nonce_bytes);
    blob.extend_from_slice(&ct);
    Ok(B64.encode(blob))
}

/// Dekripsi base64(nonce(12) || ciphertext) -> plaintext.
pub fn open(blob_b64: &str, key: &[u8]) -> Result<String, String> {
    let blob = B64
        .decode(blob_b64.trim())
        .map_err(|_| "base64 tidak valid".to_string())?;
    if blob.len() < 13 {
        return Err("blob terlalu pendek".to_string());
    }
    let cipher = Aes256Gcm::new(&key_from(key)?);
    let (nonce_bytes, ct) = blob.split_at(12);
    let pt = cipher
        .decrypt(Nonce::from_slice(nonce_bytes), ct)
        .map_err(|_| "dekripsi gagal (kunci salah / data rusak)".to_string())?;
    String::from_utf8(pt).map_err(|_| "hasil bukan UTF-8".to_string())
}

/// Buat kunci acak 32 byte -> base64.
pub fn new_key() -> String {
    use rand::RngCore;
    let mut k = [0u8; 32];
    rand::thread_rng().fill_bytes(&mut k);
    B64.encode(k)
}

// ---------------------------------------------------------------- JNI ----

#[cfg(target_os = "android")]
mod jni_bridge {
    use super::*;
    use jni::objects::{JObject, JString};
    use jni::sys::{jboolean, jstring};
    use jni::JNIEnv;

    fn to_js(env: &mut JNIEnv, s: &str) -> jstring {
        env.new_string(s)
            .map(|j| j.into_raw())
            .unwrap_or(std::ptr::null_mut())
    }

    fn jstr(env: &mut JNIEnv, s: &JString) -> String {
        env.get_string(s).map(|v| v.into()).unwrap_or_default()
    }

    fn err_json(e: &str) -> String {
        format!(
            "{{\"error\":{}}}",
            serde_json::to_string(e).unwrap_or_else(|_| "\"error\"".into())
        )
    }

    #[no_mangle]
    pub extern "system" fn Java_com_zdevlops_zoto_Zoto_nativeVersion(
        mut env: JNIEnv,
        _this: JObject,
    ) -> jstring {
        to_js(&mut env, VERSION)
    }

    #[no_mangle]
    pub extern "system" fn Java_com_zdevlops_zoto_Zoto_nativePlanChain(
        mut env: JNIEnv,
        _this: JObject,
        agents: JString,
        text: JString,
    ) -> jstring {
        let a = jstr(&mut env, &agents);
        let t = jstr(&mut env, &text);
        let out = plan_chain(&a, &t).unwrap_or_else(|e| err_json(&e));
        to_js(&mut env, &out)
    }

    #[no_mangle]
    pub extern "system" fn Java_com_zdevlops_zoto_Zoto_nativeSeal(
        mut env: JNIEnv,
        _this: JObject,
        plain: JString,
        key: JString,
    ) -> jstring {
        let p = jstr(&mut env, &plain);
        let k = jstr(&mut env, &key);
        let kb = B64.decode(k.trim()).unwrap_or_default();
        let out = seal(&p, &kb).unwrap_or_else(|e| format!("ERR:{e}"));
        to_js(&mut env, &out)
    }

    #[no_mangle]
    pub extern "system" fn Java_com_zdevlops_zoto_Zoto_nativeOpen(
        mut env: JNIEnv,
        _this: JObject,
        blob: JString,
        key: JString,
    ) -> jstring {
        let b = jstr(&mut env, &blob);
        let k = jstr(&mut env, &key);
        let kb = B64.decode(k.trim()).unwrap_or_default();
        let out = open(&b, &kb).unwrap_or_else(|e| format!("ERR:{e}"));
        to_js(&mut env, &out)
    }

    #[no_mangle]
    pub extern "system" fn Java_com_zdevlops_zoto_Zoto_nativeNewKey(
        mut env: JNIEnv,
        _this: JObject,
    ) -> jstring {
        to_js(&mut env, &new_key())
    }

    #[no_mangle]
    pub extern "system" fn Java_com_zdevlops_zoto_Zoto_nativeSelfTest(
        _env: JNIEnv,
        _this: JObject,
    ) -> jboolean {
        let key = new_key();
        let kb = B64.decode(&key).unwrap_or_default();
        let crypto_ok = seal("zoto", &kb)
            .and_then(|c| open(&c, &kb))
            .map(|v| v == "zoto")
            .unwrap_or(false);
        let plan_ok = plan_chain(
            r#"[{"id":"1","handle":"model-1"},{"id":"2","handle":"model-2"}]"#,
            "@model-1 cari ide @model-2 bikin vo",
        )
        .map(|j| j.contains("\"mode\":\"chain\"") && j.contains("cari ide"))
        .unwrap_or(false);
        if crypto_ok && plan_ok { 1 } else { 0 }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn chain_parses_tags() {
        let agents = r#"[{"id":"a1","handle":"model-1"},{"id":"a2","handle":"model-2"}]"#;
        let out = plan_chain(agents, "@model-1 cari ide, kirim @model-2 bikin voice over").unwrap();
        assert!(out.contains("\"mode\":\"chain\""));
        assert!(out.contains("cari ide"));
        assert!(out.contains("bikin voice over"));
        assert!(out.contains("\"agentId\":\"a2\""));
    }

    #[test]
    fn broadcast_without_tags() {
        let agents = r#"[{"id":"a1","handle":"model-1"}]"#;
        let out = plan_chain(agents, "halo semua").unwrap();
        assert!(out.contains("\"mode\":\"broadcast\""));
    }

    #[test]
    fn unknown_tag_is_broadcast() {
        let agents = r#"[{"id":"a1","handle":"model-1"}]"#;
        let out = plan_chain(agents, "@model-9 halo").unwrap();
        assert!(out.contains("\"mode\":\"broadcast\""));
    }

    #[test]
    fn tag_case_insensitive() {
        let agents = r#"[{"id":"a1","handle":"model-1"}]"#;
        let out = plan_chain(agents, "@MODEL-1 cari ide").unwrap();
        assert!(out.contains("\"mode\":\"chain\""));
    }

    #[test]
    fn seal_roundtrip() {
        let k = new_key();
        let kb = B64.decode(&k).unwrap();
        let c = seal("rahasia", &kb).unwrap();
        assert_eq!(open(&c, &kb).unwrap(), "rahasia");
    }

    #[test]
    fn open_wrong_key_fails() {
        let k1 = B64.decode(new_key()).unwrap();
        let k2 = B64.decode(new_key()).unwrap();
        let c = seal("x", &k1).unwrap();
        assert!(open(&c, &k2).is_err());
    }

    #[test]
    fn empty_text_broadcast() {
        let agents = r#"[{"id":"a1","handle":"model-1"}]"#;
        let out = plan_chain(agents, "   ").unwrap();
        assert!(out.contains("broadcast"));
    }

    #[test]
    fn unicode_safe() {
        let agents = r#"[{"id":"a1","handle":"model-1"},{"id":"a2","handle":"model-2"}]"#;
        let out = plan_chain(agents, "@model-1 buat lagu 🎵 @model-2 aransemen").unwrap();
        assert!(out.contains("aransemen"));
    }

    #[test]
    fn missing_task_falls_back() {
        let agents = r#"[{"id":"a1","handle":"model-1"},{"id":"a2","handle":"model-2"}]"#;
        let out = plan_chain(agents, "@model-1 @model-2").unwrap();
        assert!(out.contains("chain"));
        assert!(out.contains(EMPTY_TASK));
    }

    #[test]
    fn trailing_connector_removed() {
        let agents = r#"[{"id":"a1","handle":"model-1"},{"id":"a2","handle":"model-2"}]"#;
        let out =
            plan_chain(agents, "@model-1 cari ide, kirim ke @model-2 bikin voice over").unwrap();
        assert!(out.contains("cari ide"));
        assert!(!out.contains("kirim ke"));
        assert!(out.contains("bikin voice over"));
    }

    #[test]
    fn preamble_used_for_first_only() {
        let agents = r#"[{"id":"a1","handle":"model-1"},{"id":"a2","handle":"model-2"}]"#;
        let out = plan_chain(agents, "Tugas besar @model-1 @model-2").unwrap();
        assert!(out.contains("Tugas besar"));
        assert!(out.contains(EMPTY_TASK));
    }

    #[test]
    fn empty_text_uses_placeholder() {
        let agents = r#"[{"id":"a1","handle":"model-1"}]"#;
        let out = plan_chain(agents, "  ").unwrap();
        assert!(out.contains(EMPTY_TASK));
    }
}
