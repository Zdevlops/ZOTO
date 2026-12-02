export interface ChatTurn {
  role: "system" | "user" | "assistant";
  content: string;
}

/**
 * Bentuk URL chat completions dari base URL apa pun.
 * - https://api.deepseek.com            -> .../v1/chat/completions
 * - https://api.deepseek.com/v1         -> .../v1/chat/completions
 * - https://openrouter.ai/api/v1        -> .../api/v1/chat/completions
 * - https://api.deepseek.com/beta       -> .../beta/chat/completions
 * - .../v1/chat/completions             -> dipakai apa adanya
 */
export function endpoint(baseUrl: string): string {
  const raw = (baseUrl || "").trim() || "https://api.openai.com/v1";
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return `${raw.replace(/\/+$/, "")}/chat/completions`;
  }

  const path = u.pathname.replace(/\/+$/, "");

  if (/\/chat\/completions$/i.test(path)) return u.toString();

  // path kosong = base host saja -> tambah /v1
  if (path === "" || path === "/") {
    return `${u.origin}/v1/chat/completions`;
  }

  return `${u.origin}${path}/chat/completions`;
}

export async function chatOnce(opts: {
  baseUrl: string;
  apiKey: string;
  model: string;
  messages: ChatTurn[];
  signal?: AbortSignal;
}): Promise<string> {
  const { baseUrl, apiKey, model, messages, signal } = opts;

  let res: Response;
  try {
    res = await fetch(endpoint(baseUrl), {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model, messages, temperature: 0.7, stream: false }),
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new Error(
      `Tidak bisa menghubungi provider (${endpoint(baseUrl)}). Cek base URL & koneksi.`
    );
  }

  const text = await res.text();
  if (!res.ok) {
    let detail = text;
    try {
      const j = JSON.parse(text);
      detail = j?.error?.message || j?.message || text;
    } catch {
      /* pakai teks mentah */
    }
    throw new Error(`HTTP ${res.status}: ${String(detail).slice(0, 300)}`);
  }

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Respons provider bukan JSON yang valid.");
  }

  const choices = (data as { choices?: Array<{ message?: { content?: unknown }; text?: string }> })
    .choices;
  if (!choices || !choices.length) throw new Error("Provider tidak mengembalikan pilihan jawaban.");

  const c = choices[0];
  const content =
    typeof c?.message?.content === "string"
      ? c.message.content
      : Array.isArray(c?.message?.content)
        ? (c!.message!.content as Array<{ text?: string }>).map((p) => p?.text || "").join("")
        : typeof c?.text === "string"
          ? c.text
          : "";

  if (!content.trim()) throw new Error("Jawaban model kosong.");
  return content.trim();
}

export async function testConnection(
  baseUrl: string,
  apiKey: string,
  model: string
): Promise<string> {
  return chatOnce({
    baseUrl,
    apiKey,
    model: model || "gpt-4o-mini",
    messages: [{ role: "user", content: "Balas satu kata: ok" }],
  });
}
