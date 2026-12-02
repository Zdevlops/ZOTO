import { bridge } from "./bridge";
import { defaultSettings, type Settings } from "./types";

const LS_KEY = "zoto.settings.v1";

function sanitize(raw: Partial<Settings> | null): Settings {
  const base = defaultSettings();
  if (!raw) return base;
  return {
    apiKey: typeof raw.apiKey === "string" ? raw.apiKey : "",
    baseUrl: typeof raw.baseUrl === "string" && raw.baseUrl.trim() ? raw.baseUrl : base.baseUrl,
    githubToken: typeof raw.githubToken === "string" ? raw.githubToken : "",
    googleClientId: typeof raw.googleClientId === "string" ? raw.googleClientId : "",
    agents: Array.isArray(raw.agents) && raw.agents.length ? raw.agents : base.agents,
    user: raw.user && typeof raw.user === "object" ? raw.user : null,
  };
}

export function loadSettings(): Settings {
  const fromNative = bridge.loadSettings();
  if (fromNative) {
    try {
      return sanitize(JSON.parse(fromNative));
    } catch {
      /* fall through */
    }
  }
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return sanitize(JSON.parse(raw));
  } catch {
    /* ignore */
  }
  return defaultSettings();
}

export function saveSettings(s: Settings): void {
  const json = JSON.stringify(s);
  const ok = bridge.saveSettings(json);
  try {
    localStorage.setItem(LS_KEY, json);
  } catch {
    /* ignore */
  }
  if (!ok && !bridge.loadSettings()) {
    /* native save unavailable; localStorage is the fallback */
  }
}

const CHAT_KEY = "zoto.chat.v1";

export function loadChat(): unknown[] {
  try {
    const raw = localStorage.getItem(CHAT_KEY);
    if (!raw) return [];
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function saveChat(messages: unknown[]): void {
  try {
    localStorage.setItem(CHAT_KEY, JSON.stringify(messages.slice(-200)));
  } catch {
    /* ignore */
  }
}
