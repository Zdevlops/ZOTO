import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { bridge, isNative } from "./lib/bridge";
import { loadChat, loadSettings, saveChat, saveSettings } from "./lib/storage";
import {
  defaultAgents,
  type ChatMessage,
  type Settings,
  type UserProfile,
} from "./lib/types";
import { planChain } from "./lib/chain";
import { chatOnce } from "./lib/providers";
import { exportGist } from "./lib/github";
import Header from "./components/Header";
import Composer from "./components/Composer";
import MeetingRoom from "./components/MeetingRoom";
import SettingsSheet from "./components/SettingsSheet";
import LoginScreen from "./components/LoginScreen";
import Toast, { type ToastState } from "./components/Toast";

type Screen = "room" | "settings";

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export default function App() {
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadChat() as ChatMessage[]);
  const [screen, setScreen] = useState<Screen>("room");
  const [running, setRunning] = useState(false);
  const [stepLabel, setStepLabel] = useState("");
  const [toast, setToast] = useState<ToastState | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const showToast = useCallback(
    (text: string, kind: "ok" | "err" | "info" = "info") => setToast({ id: uid(), text, kind }),
    []
  );

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveChat(messages);
  }, [messages]);

  // Jembatan hasil Google Sign-In dari Android (ZotoBridge.java -> window.ZotoAuth)
  useEffect(() => {
    window.ZotoAuth = (payload: unknown) => {
      const p = (payload || {}) as Partial<UserProfile> & { error?: string };
      if (p.error) {
        showToast(p.error, "err");
        return;
      }
      const user: UserProfile = {
        name: p.name || (p.email ? p.email.split("@")[0] : "Pengguna"),
        email: p.email || "",
        picture: p.picture,
        sub: p.sub,
        local: false,
      };
      setSettings((s) => ({ ...s, user }));
      showToast(`Masuk sebagai ${user.name}`, "ok");
    };
    return () => {
      window.ZotoAuth = undefined;
    };
  }, [showToast]);

  const activeAgents = useMemo(() => settings.agents.filter((a) => a.enabled), [settings.agents]);

  const pushMessage = useCallback((m: ChatMessage) => setMessages((prev) => [...prev, m]), []);

  const updateMessage = useCallback(
    (id: string, patch: Partial<ChatMessage>) =>
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m))),
    []
  );

  const updateSettings = useCallback(
    (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })),
    []
  );

  const runChain = useCallback(
    async (text: string) => {
      if (running) return;
      if (!settings.apiKey.trim()) {
        showToast("Isi API key dulu di Setting → Secret Settings.", "err");
        setScreen("settings");
        return;
      }
      if (!activeAgents.length) {
        showToast("Tidak ada model aktif. Aktifkan minimal satu di Setting.", "err");
        setScreen("settings");
        return;
      }

      const plan = planChain(text, activeAgents, bridge.planChain);

      pushMessage({ id: uid(), role: "user", content: text, ts: Date.now() });

      const controller = new AbortController();
      abortRef.current = controller;
      setRunning(true);
      bridge.vibrate(10);

      const history = messages.slice(-8).map((m) => ({
        role: (m.role === "user" ? "user" : "assistant") as "user" | "assistant",
        content: m.content,
      }));

      let previous = "";
      try {
        for (let i = 0; i < plan.steps.length; i++) {
          const step = plan.steps[i];
          const agent = activeAgents.find((a) => a.id === step.agentId) || activeAgents[0];
          const placeholderId = uid();

          setStepLabel(`${i + 1}/${plan.steps.length} · ${agent.name}`);
          pushMessage({
            id: placeholderId,
            role: "assistant",
            content: "",
            ts: Date.now(),
            agentId: agent.id,
            agentName: agent.name,
            color: agent.color,
            status: "pending",
            step: i + 1,
          });

          const sys: string[] = [];
          if (agent.system) sys.push(agent.system);
          if (plan.preamble) sys.push(`Konteks dari pengguna: ${plan.preamble}`);
          if (previous) {
            sys.push(
              `Kamu bagian dari rangkaian rapat antar-model. Hasil rekan sebelumnya:\n\n${previous}`
            );
          }

          try {
            const answer = await chatOnce({
              baseUrl: (agent.baseUrl || "").trim() || settings.baseUrl,
              apiKey: (agent.apiKey || "").trim() || settings.apiKey.trim(),
              model: agent.model,
              signal: controller.signal,
              messages: [
                ...(sys.length ? [{ role: "system" as const, content: sys.join("\n\n") }] : []),
                ...history,
                { role: "user" as const, content: step.task },
              ],
            });

            updateMessage(placeholderId, { content: answer, status: "done" });
            previous = `【${agent.name}】\n${answer}`;
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            if (controller.signal.aborted) {
              updateMessage(placeholderId, { content: "Dibatalkan.", status: "error" });
              break;
            }
            updateMessage(placeholderId, { content: `⚠️ ${msg}`, status: "error" });
            showToast(`${agent.name} gagal: ${msg.slice(0, 100)}`, "err");
            break;
          }
        }
      } finally {
        setRunning(false);
        setStepLabel("");
        abortRef.current = null;
        bridge.vibrate(14);
      }
    },
    [activeAgents, messages, running, settings.apiKey, settings.baseUrl, showToast, pushMessage, updateMessage]
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
    setRunning(false);
    setStepLabel("");
  }, []);

  const clearChat = useCallback(() => {
    setMessages([]);
    showToast("Percakapan dibersihkan.", "info");
  }, [showToast]);

  const exportToGist = useCallback(async () => {
    if (!settings.githubToken.trim()) {
      showToast("Isi GitHub token di Setting → Secret Settings.", "err");
      setScreen("settings");
      return;
    }
    if (!messages.length) {
      showToast("Belum ada percakapan untuk diekspor.", "info");
      return;
    }
    showToast("Mengunggah transkrip ke GitHub…", "info");
    try {
      const url = await exportGist(settings.githubToken.trim(), messages);
      showToast("Transkrip tersimpan di GitHub Gist.", "ok");
      if (url) bridge.openUrl(url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Ekspor gagal.", "err");
    }
  }, [messages, settings.githubToken, showToast]);

  const speakLast = useCallback(() => {
    const last = [...messages].reverse().find((m) => m.role === "assistant" && m.content);
    if (!last) {
      showToast("Belum ada jawaban untuk dibacakan.", "info");
      return;
    }
    bridge.speak(last.content);
  }, [messages, showToast]);

  const signInGoogle = useCallback(() => {
    if (!isNative) {
      showToast("Login Google hanya tersedia di APK. Di browser pakai mode lokal.", "info");
      return;
    }
    bridge.signInGoogle(settings.googleClientId.trim());
  }, [settings.googleClientId, showToast]);

  // Tombol back Android: tutup sheet dulu, baru keluar app.
  useEffect(() => {
    const w = window as unknown as { __zotoBack?: () => boolean };
    w.__zotoBack = () => {
      if (screen === "settings") {
        setScreen("room");
        return true;
      }
      return false;
    };
    return () => {
      delete w.__zotoBack;
    };
  }, [screen]);

  const continueLocal = useCallback(() => {
    setSettings((s) => ({ ...s, user: { name: "Mode Lokal", email: "", local: true } }));
    showToast("Masuk mode lokal.", "ok");
  }, [showToast]);

  const signOut = useCallback(() => setSettings((s) => ({ ...s, user: null })), []);

  const resetAgents = useCallback(() => {
    updateSettings({ agents: defaultAgents() });
    showToast("Model dikembalikan ke bawaan.", "ok");
  }, [updateSettings, showToast]);

  if (!settings.user) {
    return (
      <div className="h-full">
        <LoginScreen
          onGoogle={signInGoogle}
          onLocal={continueLocal}
          platform={bridge.platform()}
        />
        <Toast toast={toast} onDone={() => setToast(null)} />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-ink-950">
      <Header
        user={settings.user}
        platform={bridge.version()}
        onOpenSettings={() => setScreen("settings")}
        onSignOut={signOut}
        onExport={exportToGist}
        onClear={clearChat}
        messageCount={messages.length}
      />

      <MeetingRoom
        messages={messages}
        agents={activeAgents}
        running={running}
        stepLabel={stepLabel}
      />

      <div className="relative">
        {messages.some((m) => m.role === "assistant" && m.content) && (
          <button
            onClick={speakLast}
            aria-label="Bacakan jawaban terakhir"
            className="absolute bottom-[112px] right-4 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-ink-700 bg-ink-900/95 text-slate-300 shadow-lg backdrop-blur active:scale-95"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
              <path d="M11 5 6 9H2v6h4l5 4z" />
              <path d="M15.5 8.5a5 5 0 0 1 0 7" />
              <path d="M18.5 5.5a9 9 0 0 1 0 13" />
            </svg>
          </button>
        )}
        <Composer
          agents={activeAgents}
          onSend={runChain}
          onStop={stop}
          running={running}
        />
      </div>

      {screen === "settings" && (
        <SettingsSheet
          settings={settings}
          onClose={() => setScreen("room")}
          onChange={updateSettings}
          onResetAgents={resetAgents}
          onToast={showToast}
        />
      )}

      <Toast toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}
