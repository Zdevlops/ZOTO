import type { ChatMessage } from "./types";

export function transcriptMarkdown(messages: ChatMessage[]): string {
  const lines = [
    "# ZOTO — Ruang Meeting",
    "",
    `Diekspor: ${new Date().toLocaleString("id-ID")}`,
    "",
  ];
  for (const m of messages) {
    if (m.role === "user") {
      lines.push(`## 🧑 ${m.agentName || "Kamu"}`);
      lines.push(m.content);
      lines.push("");
    } else if (m.role === "assistant") {
      lines.push(`## 🤖 ${m.agentName || "Model"}`);
      lines.push(m.content);
      lines.push("");
    } else {
      lines.push(`> ${m.content}`);
      lines.push("");
    }
  }
  return lines.join("\n");
}

export async function exportGist(token: string, messages: ChatMessage[]): Promise<string> {
  const res = await fetch("https://api.github.com/gists", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      description: "ZOTO — Ruang Meeting",
      public: false,
      files: {
        "zoto-meeting.md": { content: transcriptMarkdown(messages) },
      },
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.message || `GitHub ${res.status}`);
  return String(data.html_url || "");
}
