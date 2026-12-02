import { useEffect, useRef } from "react";
import type { Agent, ChatMessage } from "../lib/types";

export default function MeetingRoom({
  messages,
  agents,
  running,
  stepLabel,
}: {
  messages: ChatMessage[];
  agents: Agent[];
  running: boolean;
  stepLabel: string;
}) {
  const endRef = useRef<HTMLDivElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 220;
    if (nearBottom || running) {
      endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages, running]);

  if (!messages.length) {
    return (
      <div className="flex flex-1 flex-col justify-center px-4 py-6">
        <div className="mx-auto w-full max-w-md">
          <div className="card p-5">
            <p className="text-[11px] font-semibold uppercase tracking-[.16em] text-neon-lime">
              Mulai rapat
            </p>
            <h2 className="mt-1.5 text-[19px] font-bold leading-snug text-white">
              Tag model, biar mereka saling oper hasil kerja.
            </h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-slate-400">
              Tulis tugas, lalu sebut model dengan <code className="font-mono text-neon-cyan">@handle</code>.
              Urutan tag = urutan kerja. Tiap model menerima hasil model sebelumnya.
            </p>
          </div>

          <div className="mt-3 card p-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.16em] text-slate-500">
              Contoh
            </p>
            <pre className="whitespace-pre-wrap break-words rounded-xl bg-ink-950 p-3 font-mono text-[11.5px] leading-relaxed text-slate-300">
{`@model-1 cari ide, kirim ke @model-2
@model-2 bikin voice over, kirim ke @model-3
@model-3 bikin video, kirim hasil ke @model-5

@model-5 rakit semuanya`}
            </pre>
            <p className="mt-2 text-[11.5px] text-slate-500">
              Kalau tidak ada tag, pesan dikirim ke <b className="text-slate-300">semua model aktif</b>.
            </p>
          </div>

          <div className="mt-3 card p-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.16em] text-slate-500">
              Model di ruangan
            </p>
            <div className="flex flex-wrap gap-1.5">
              {agents.length ? (
                agents.map((a) => (
                  <span
                    key={a.id}
                    className="rounded-full border px-2 py-0.5 text-[11px] font-medium"
                    style={{ borderColor: `${a.color}55`, color: a.color, background: `${a.color}10` }}
                  >
                    @{a.handle}
                  </span>
                ))
              ) : (
                <span className="text-[12px] text-slate-500">
                  Belum ada model aktif — buka Setting.
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={boxRef} className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-3">
      <div className="mx-auto w-full max-w-2xl space-y-3.5">
        {messages.map((m) => (
          <Bubble key={m.id} m={m} />
        ))}

        {running && (
          <div className="flex items-center gap-2 px-1 text-[11.5px] text-slate-500">
            <span className="flex gap-1">
              <i className="h-1.5 w-1.5 animate-pulseSoft rounded-full bg-neon-lime" />
              <i className="h-1.5 w-1.5 animate-pulseSoft rounded-full bg-neon-lime [animation-delay:.2s]" />
              <i className="h-1.5 w-1.5 animate-pulseSoft rounded-full bg-neon-lime [animation-delay:.4s]" />
            </span>
            {stepLabel || "memproses…"}
          </div>
        )}
        <div ref={endRef} />
      </div>
    </div>
  );
}

function Bubble({ m }: { m: ChatMessage }) {
  const isUser = m.role === "user";
  const isSystem = m.role === "system";
  const color = m.color || "#a06bff";

  if (isSystem) {
    return (
      <p className="px-2 text-center text-[11px] text-slate-600">{m.content}</p>
    );
  }

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[86%] animate-slide-up rounded-2xl rounded-br-md bg-neon-lime px-3.5 py-2.5 text-[14px] font-medium leading-relaxed text-ink-950">
          {m.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-2.5 animate-slide-up">
      <div
        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold text-ink-950"
        style={{ background: color }}
      >
        {m.step ?? "•"}
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2">
          <span className="text-[11.5px] font-semibold" style={{ color }}>
            {m.agentName || "Model"}
          </span>
          {m.status === "pending" && (
            <span className="text-[10px] italic text-slate-500">sedang mengetik…</span>
          )}
          {m.status === "error" && (
            <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-rose-400">
              gagal
            </span>
          )}
        </div>
        <div
          className={`whitespace-pre-wrap break-words rounded-2xl rounded-tl-md border px-3.5 py-2.5 text-[14px] leading-relaxed ${
            m.status === "error"
              ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
              : "border-ink-700 bg-ink-900/90 text-slate-100"
          }`}
        >
          {m.content || (
            <span className="inline-flex gap-1 align-middle">
              <i className="h-1.5 w-1.5 animate-pulseSoft rounded-full bg-slate-500" />
              <i className="h-1.5 w-1.5 animate-pulseSoft rounded-full bg-slate-500 [animation-delay:.15s]" />
              <i className="h-1.5 w-1.5 animate-pulseSoft rounded-full bg-slate-500 [animation-delay:.3s]" />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
