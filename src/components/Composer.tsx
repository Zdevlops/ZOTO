import { useEffect, useRef, useState } from "react";
import { bridge } from "../lib/bridge";
import type { Agent } from "../lib/types";

export default function Composer({
  agents,
  onSend,
  onStop,
  running,
  placeholder,
}: {
  agents: Agent[];
  onSend: (text: string) => void;
  onStop: () => void;
  running: boolean;
  placeholder?: string;
}) {
  const [text, setText] = useState("");
  const [showMentions, setShowMentions] = useState(false);
  const taRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "0px";
    ta.style.height = Math.min(ta.scrollHeight, 132) + "px";
  }, [text]);

  const submit = () => {
    const t = text.trim();
    if (!t || running) return;
    onSend(t);
    setText("");
    setShowMentions(false);
    bridge.vibrate(10);
  };

  const insertMention = (handle: string) => {
    setText((prev) => {
      const needsSpace = prev.length > 0 && !/\s$/.test(prev);
      return `${prev}${needsSpace ? " " : ""}@${handle} `;
    });
    setShowMentions(false);
    taRef.current?.focus();
  };

  return (
    <div className="safe-bottom sticky bottom-0 z-30 border-t border-ink-800/80 bg-ink-950/90 px-3 pb-2 pt-2 backdrop-blur-xl">
      {showMentions && (
        <div className="mb-2 flex flex-wrap gap-1.5 rounded-xl border border-ink-700 bg-ink-900 p-2">
          {agents.length ? (
            agents.map((a) => (
              <button
                key={a.id}
                onClick={() => insertMention(a.handle)}
                className="rounded-lg border px-2 py-1 text-[11.5px] font-medium active:scale-95"
                style={{ borderColor: `${a.color}55`, color: a.color, background: `${a.color}12` }}
              >
                @{a.handle}
              </button>
            ))
          ) : (
            <span className="px-1 text-[11.5px] text-slate-500">Belum ada model aktif.</span>
          )}
        </div>
      )}

      <div className="flex items-end gap-2">
        <button
          onClick={() => setShowMentions((v) => !v)}
          aria-label="Tag model"
          className={`mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-[15px] font-bold transition ${
            showMentions
              ? "border-neon-lime/60 bg-neon-lime/15 text-neon-lime"
              : "border-ink-700 bg-ink-850 text-slate-400"
          }`}
        >
          @
        </button>

        <div className="relative flex-1">
          <textarea
            ref={taRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            rows={1}
            placeholder={placeholder || "Tulis tugas, tag model dengan @…"}
            className="field max-h-[132px] min-h-[40px] resize-none py-2.5 pr-10 leading-snug"
          />
          {text.length > 0 && !running && (
            <button
              onClick={submit}
              aria-label="Kirim"
              className="absolute bottom-1.5 right-1.5 flex h-8 w-8 items-center justify-center rounded-lg bg-neon-lime text-ink-950 active:scale-95"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path d="M12 19V5M5 12l7-7 7 7" />
              </svg>
            </button>
          )}
        </div>

        <button
          onClick={running ? onStop : submit}
          disabled={!running && !text.trim()}
          className={`mb-0.5 flex h-10 shrink-0 items-center justify-center rounded-xl px-3.5 text-[13px] font-semibold transition active:scale-95 disabled:opacity-40 ${
            running
              ? "bg-rose-500/20 text-rose-300"
              : "bg-neon-lime text-ink-950"
          }`}
        >
          {running ? "Stop" : "Kirim"}
        </button>
      </div>

      <p className="mt-1 px-1 text-center text-[10px] text-slate-600">
        Enter kirim · Shift+Enter baris baru · @ untuk tag model
      </p>
    </div>
  );
}
