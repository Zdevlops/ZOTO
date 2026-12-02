export interface Agent {
  id: string;
  name: string;
  handle: string;
  model: string;
  color: string;
  enabled: boolean;
  baseUrl?: string;
  apiKey?: string;
  system?: string;
}

export interface UserProfile {
  name: string;
  email: string;
  picture?: string;
  sub?: string;
  local?: boolean;
}

export interface Settings {
  apiKey: string;
  baseUrl: string;
  githubToken: string;
  googleClientId: string;
  agents: Agent[];
  user: UserProfile | null;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  ts: number;
  agentId?: string;
  agentName?: string;
  color?: string;
  status?: "pending" | "done" | "error";
  step?: number;
}

export const PALETTE = ["#b6ff3c", "#3ce0ff", "#a06bff", "#ffb43c", "#ff5c8a", "#4ade80"];

export function defaultAgents(): Agent[] {
  return [
    { id: "a1", name: "Model 1 · Ide", handle: "model-1", model: "deepseek-v4.1-flash", color: PALETTE[0], enabled: true, system: "Kamu adalah periset ide. Beri ide yang tajam, singkat, dan bisa langsung dieksekusi." },
    { id: "a2", name: "Model 2 · Voice Over", handle: "model-2", model: "gpt-4o-mini", color: PALETTE[1], enabled: true, system: "Kamu penulis naskah voice over. Tulis naskah siap baca, natural, dengan tanda jeda." },
    { id: "a3", name: "Model 3 · Video", handle: "model-3", model: "gpt-4o", color: PALETTE[2], enabled: true, system: "Kamu sutradara video. Buat storyboard per detik beserta prompt visual." },
    { id: "a4", name: "Model 4 · Audio", handle: "model-4", model: "gpt-4o-mini", color: PALETTE[3], enabled: true, system: "Kamu penata audio. Tentukan musik, SFX, dan timing." },
    { id: "a5", name: "Model 5 · Rakit", handle: "model-5", model: "gpt-4o", color: PALETTE[4], enabled: true, system: "Kamu perakit akhir. Gabungkan semua masukan rekan menjadi satu paket produksi final yang rapi." },
  ];
}

export function defaultSettings(): Settings {
  return {
    apiKey: "",
    baseUrl: "https://api.deepseek.com/v1",
    githubToken: "",
    googleClientId: "",
    agents: defaultAgents(),
    user: null,
  };
}
