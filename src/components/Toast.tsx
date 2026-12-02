import { useEffect } from "react";

export interface ToastState {
  id: string;
  text: string;
  kind: "ok" | "err" | "info";
}

export default function Toast({ toast, onDone }: { toast: ToastState | null; onDone: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDone, toast.kind === "err" ? 4600 : 2600);
    return () => clearTimeout(t);
  }, [toast, onDone]);

  if (!toast) return null;

  const tone =
    toast.kind === "ok"
      ? "border-neon-lime/40 bg-neon-lime/15 text-neon-lime"
      : toast.kind === "err"
        ? "border-rose-500/40 bg-rose-500/15 text-rose-200"
        : "border-ink-600 bg-ink-800 text-slate-200";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4">
      <div
        className={`animate-slide-up max-w-md rounded-xl border px-4 py-2.5 text-[12.5px] font-medium shadow-2xl backdrop-blur ${tone}`}
      >
        {toast.text}
      </div>
    </div>
  );
}
