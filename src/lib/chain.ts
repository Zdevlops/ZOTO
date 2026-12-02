import type { Agent } from "./types";

export interface ChainStep {
  agentId: string;
  handle: string;
  task: string;
}

export interface ChainPlan {
  mode: "chain" | "broadcast";
  steps: ChainStep[];
  preamble: string;
}

export const EMPTY_TASK = "Lanjutkan pekerjaan berdasarkan hasil rekan sebelumnya.";

const MENTION = /@([A-Za-z0-9_-]+)/g;

// Buang ekor kalimat penyambung: "cari ide, kirim ke" -> "cari ide"
const TRAILING_CONNECTOR =
  /[\s,;.]*(?:kirim(?:kan)?|lanjut(?:kan)?|terus(?:kan)?|pass(?:kan)?|forward(?:kan)?|berikan)\s+(?:ke|kepada)\s*$/i;

function cleanTask(raw: string): string {
  let t = raw.trim();
  for (let i = 0; i < 2; i++) {
    const next = t.replace(TRAILING_CONNECTOR, "").trim();
    if (next === t) break;
    t = next;
  }
  return t.replace(/^[,;:\-–—\s]+/, "").trim();
}

export interface MentionHit {
  agent: Agent;
  start: number;
  end: number;
}

export function findMentions(text: string, agents: Agent[]): MentionHit[] {
  const hits: MentionHit[] = [];
  MENTION.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = MENTION.exec(text)) !== null) {
    const key = m[1].toLowerCase();
    const agent = agents.find(
      (a) => a.handle.toLowerCase() === key || a.name.toLowerCase() === key
    );
    if (agent) hits.push({ agent, start: m.index, end: m.index + m[0].length });
  }
  return hits;
}

export function buildChain(text: string, agents: Agent[]): ChainPlan {
  const hits = findMentions(text, agents);

  if (hits.length === 0) {
    return {
      mode: "broadcast",
      preamble: "",
      steps: agents.map((a) => ({
        agentId: a.id,
        handle: a.handle,
        task: text.trim() || EMPTY_TASK,
      })),
    };
  }

  const preamble = text.slice(0, hits[0].start).trim();
  const steps: ChainStep[] = hits.map((h, i) => {
    const next = hits[i + 1];
    const raw = text.slice(h.end, next ? next.start : text.length);
    const task = cleanTask(raw);
    return {
      agentId: h.agent.id,
      handle: h.agent.handle,
      task: task || (i === 0 && preamble ? preamble : EMPTY_TASK),
    };
  });

  return { mode: "chain", steps, preamble };
}

/** Pakai planner Rust kalau tersedia; validasi hasilnya, kalau aneh pakai JS. */
export function planChain(
  text: string,
  agents: Agent[],
  nativePlanner: (agentsJson: string, message: string) => string
): ChainPlan {
  const fallback = buildChain(text, agents);
  try {
    const raw = nativePlanner(
      JSON.stringify(agents.map((a) => ({ id: a.id, handle: a.handle }))),
      text
    );
    if (!raw) return fallback;

    const parsed = JSON.parse(raw) as ChainPlan;
    if (!parsed || !Array.isArray(parsed.steps) || parsed.steps.length === 0) return fallback;

    const ids = new Set(agents.map((a) => a.id));
    const valid = parsed.steps.every(
      (s) => s && typeof s.agentId === "string" && ids.has(s.agentId)
    );
    if (!valid) return fallback;

    return {
      mode: parsed.mode === "chain" ? "chain" : "broadcast",
      preamble: typeof parsed.preamble === "string" ? parsed.preamble : "",
      steps: parsed.steps.map((s) => ({
        agentId: s.agentId,
        handle: s.handle || "",
        task: (s.task || "").trim() || EMPTY_TASK,
      })),
    };
  } catch {
    return fallback;
  }
}
