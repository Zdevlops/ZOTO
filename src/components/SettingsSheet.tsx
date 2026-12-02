import { useState } from "react";
import { isNative } from "../lib/bridge";
import { testConnection } from "../lib/providers";
import { PALETTE, type Agent, type Settings } from "../lib/types";

export default function SettingsSheet({
  settings,
  onClose,
  onChange,
  onResetAgents,
  onToast,
}: {
  settings: Settings;
  onClose: () => void;
  onChange: (patch: Partial<Settings>) => void;
  onResetAgents: () => void;
  onToast: (text: string, kind?: "ok" | "err" | "info") => void;
}) {
  const [tab, setTab] = useState<"secret" | "models" | "account">("secret");

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-ink-950 animate-fade-in">
      <div className="safe-top flex items-center gap-3 border-b border-ink-800 px-4 py-3">
        <button
          onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-ink-700 bg-ink-850 text-slate-300"
          aria-label="Tutup"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <h2 className="flex-1 text-[15px] font-bold text-white">Pengaturan</h2>
      </div>

      <div className="flex gap-1 border-b border-ink-800 px-3 py-2">
        {[
          ["secret", "Secret Settings"],
          ["models", "Model"],
          ["account", "Akun"],
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k as typeof tab)}
            className={`flex-1 rounded-lg px-2 py-2 text-[12.5px] font-semibold transition ${
              tab === k ? "bg-neon-lime/15 text-neon-lime" : "text-slate-400"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 safe-bottom">
        {tab === "secret" && <SecretTab settings={settings} onChange={onChange} onToast={onToast} />}
        {tab === "models" && (
          <ModelsTab settings={settings} onChange={onChange} onResetAgents={onResetAgents} />
        )}
        {tab === "account" && <AccountTab settings={settings} onChange={onChange} onToast={onToast} />}
      </div>
    </div>
  );
}

function SecretTab({
  settings,
  onChange,
  onToast,
}: {
  settings: Settings;
  onChange: (p: Partial<Settings>) => void;
  onToast: (t: string, k?: "ok" | "err" | "info") => void;
}) {
  const [showKey, setShowKey] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [testing, setTesting] = useState(false);

  const test = async () => {
    if (!settings.apiKey.trim()) {
      onToast("API key masih kosong.", "err");
      return;
    }
    setTesting(true);
    try {
      const out = await testConnection(settings.baseUrl, settings.apiKey.trim(), settings.agents[0]?.model || "gpt-4o-mini");
      onToast(`Koneksi OK: "${out.slice(0, 40)}"`, "ok");
    } catch (e) {
      onToast(e instanceof Error ? e.message : "Koneksi gagal.", "err");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="card p-4">
        <p className="mb-1 text-[13px] font-bold text-white">Secret Settings</p>
        <p className="text-[11.5px] leading-relaxed text-slate-500">
          Tersimpan di perangkat. Di APK dienkripsi Rust (AES-256-GCM), kuncinya di Android Keystore.
        </p>
      </div>

      <div>
        <label className="label">API Key</label>
        <div className="relative">
          <input
            type={showKey ? "text" : "password"}
            value={settings.apiKey}
            onChange={(e) => onChange({ apiKey: e.target.value })}
            placeholder="sk-…"
            autoComplete="off"
            spellCheck={false}
            className="field pr-16 font-mono text-[13px]"
          />
          <button
            onClick={() => setShowKey((v) => !v)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-400"
          >
            {showKey ? "Sembunyi" : "Lihat"}
          </button>
        </div>
      </div>

      <div>
        <label className="label">Base URL</label>
        <input
          type="url"
          value={settings.baseUrl}
          onChange={(e) => onChange({ baseUrl: e.target.value })}
          placeholder="https://api.deepseek.com/v1"
          autoComplete="off"
          spellCheck={false}
          className="field font-mono text-[13px]"
        />
        <p className="mt-1.5 text-[11px] text-slate-500">
          Akhiran <span className="font-mono">/v1</span> atau URL lengkap{" "}
          <span className="font-mono">…/chat/completions</span> sama-sama diterima.
        </p>
      </div>

      <div>
        <label className="label">Token GitHub</label>
        <div className="relative">
          <input
            type={showToken ? "text" : "password"}
            value={settings.githubToken}
            onChange={(e) => onChange({ githubToken: e.target.value })}
            placeholder="github_pat_… atau ghp_…"
            autoComplete="off"
            spellCheck={false}
            className="field pr-16 font-mono text-[13px]"
          />
          <button
            onClick={() => setShowToken((v) => !v)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-400"
          >
            {showToken ? "Sembunyi" : "Lihat"}
          </button>
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">
          Dipakai untuk mengekspor transkrip rapat ke GitHub Gist (scope minimal: <span className="font-mono">gist</span>).
        </p>
      </div>

      <button onClick={test} disabled={testing} className="btn-ghost w-full">
        {testing ? "Menguji…" : "Tes koneksi provider"}
      </button>
    </div>
  );
}

function ModelsTab({
  settings,
  onChange,
  onResetAgents,
}: {
  settings: Settings;
  onChange: (p: Partial<Settings>) => void;
  onResetAgents: () => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);

  const patchAgent = (id: string, patch: Partial<Agent>) => {
    onChange({ agents: settings.agents.map((a) => (a.id === id ? { ...a, ...patch } : a)) });
  };

  const cycleColor = (a: Agent) => {
    const i = PALETTE.indexOf(a.color);
    patchAgent(a.id, { color: PALETTE[(i + 1) % PALETTE.length] });
  };

  return (
    <div className="space-y-3">
      <div className="card p-4">
        <p className="text-[13px] font-bold text-white">Model di ruang meeting</p>
        <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">
          Handle dipakai untuk tag (<span className="font-mono">@model-1</span>). Matikan model yang
          tidak ingin ikut.
        </p>
      </div>

      {settings.agents.map((a) => {
        const open = openId === a.id;
        return (
          <div key={a.id} className="card overflow-hidden">
            <div className="flex items-center gap-3 p-3.5">
              <button
                onClick={() => cycleColor(a)}
                className="h-8 w-8 shrink-0 rounded-lg text-[11px] font-bold text-ink-950"
                style={{ background: a.color }}
                title="Ganti warna"
              >
                {a.handle.replace("model-", "")}
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-semibold text-white">{a.name}</p>
                <p className="truncate font-mono text-[11px] text-slate-500">
                  @{a.handle} · {a.model}
                </p>
              </div>
              <Toggle on={a.enabled} onClick={() => patchAgent(a.id, { enabled: !a.enabled })} />
              <button
                onClick={() => setOpenId(open ? null : a.id)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-ink-700 text-slate-400"
                aria-label="Detail model"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  className={`transition ${open ? "rotate-180" : ""}`}
                >
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>
            </div>

            {open && (
              <div className="animate-fade-in space-y-3 border-t border-ink-700/60 p-3.5">
                <div>
                  <label className="label">Nama</label>
                  <input
                    value={a.name}
                    onChange={(e) => patchAgent(a.id, { name: e.target.value })}
                    className="field py-2.5 text-[13px]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="label">Handle</label>
                    <input
                      value={a.handle}
                      onChange={(e) =>
                        patchAgent(a.id, {
                          handle: e.target.value.replace(/[^A-Za-z0-9_-]/g, "").toLowerCase(),
                        })
                      }
                      className="field py-2.5 font-mono text-[12.5px]"
                    />
                  </div>
                  <div>
                    <label className="label">Model ID</label>
                    <input
                      value={a.model}
                      onChange={(e) => patchAgent(a.id, { model: e.target.value })}
                      className="field py-2.5 font-mono text-[12.5px]"
                    />
                  </div>
                </div>
                <div>
                  <label className="label">Peran / sistem prompt</label>
                  <textarea
                    value={a.system || ""}
                    onChange={(e) => patchAgent(a.id, { system: e.target.value })}
                    rows={3}
                    className="field resize-none py-2.5 text-[13px] leading-snug"
                  />
                </div>
                <details className="rounded-lg border border-ink-700/70 p-3">
                  <summary className="cursor-pointer text-[12px] font-semibold text-slate-400">
                    Override provider (opsional)
                  </summary>
                  <div className="mt-2 space-y-2">
                    <input
                      value={a.baseUrl || ""}
                      onChange={(e) => patchAgent(a.id, { baseUrl: e.target.value })}
                      placeholder="Base URL khusus model ini"
                      className="field py-2 font-mono text-[12px]"
                    />
                    <input
                      value={a.apiKey || ""}
                      onChange={(e) => patchAgent(a.id, { apiKey: e.target.value })}
                      placeholder="API key khusus model ini"
                      type="password"
                      className="field py-2 font-mono text-[12px]"
                    />
                  </div>
                </details>
              </div>
            )}
          </div>
        );
      })}

      <button onClick={onResetAgents} className="btn-ghost w-full">
        Kembalikan model bawaan
      </button>
    </div>
  );
}

function AccountTab({
  settings,
  onChange,
  onToast,
}: {
  settings: Settings;
  onChange: (p: Partial<Settings>) => void;
  onToast: (t: string, k?: "ok" | "err" | "info") => void;
}) {
  return (
    <div className="space-y-4">
      <div className="card p-4">
        <p className="label">Akun</p>
        <p className="text-[14px] font-semibold text-white">{settings.user?.name}</p>
        <p className="text-[12px] text-slate-500">
          {settings.user?.email || (settings.user?.local ? "Mode lokal — tanpa akun" : "—")}
        </p>
      </div>

      <div>
        <label className="label">Google Client ID</label>
        <input
          value={settings.googleClientId}
          onChange={(e) => onChange({ googleClientId: e.target.value })}
          placeholder="xxxxx.apps.googleusercontent.com"
          spellCheck={false}
          className="field font-mono text-[12.5px]"
        />
        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
          {isNative
            ? "Opsional. Tanpa Client ID, tombol Google tetap bisa dipakai (tanpa idToken). Isi Client ID tipe Web/Android dari Google Cloud Console — package com.zdevlops.zoto, SHA-1 keystore ada di README."
            : "Hanya dipakai di build APK."}
        </p>
      </div>

      <button
        onClick={() => {
          onChange({ apiKey: "", githubToken: "" });
          onToast("API key & GitHub token dihapus.", "ok");
        }}
        className="btn w-full border border-neon-rose/40 bg-neon-rose/10 text-neon-rose"
      >
        Hapus secrets
      </button>
    </div>
  );
}

function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? "bg-neon-lime" : "bg-ink-600"}`}
      aria-pressed={on}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
          on ? "left-[22px]" : "left-0.5"
        }`}
      />
    </button>
  );
}
