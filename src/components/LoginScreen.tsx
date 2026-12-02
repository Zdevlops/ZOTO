import type { ReactNode } from "react";
import { isNative } from "../lib/bridge";

export default function LoginScreen({
  onGoogle,
  onLocal,
  platform,
  children,
}: {
  onGoogle: () => void;
  onLocal: () => void;
  platform: string;
  children?: ReactNode;
}) {
  return (
    <div className="safe-top safe-bottom flex min-h-full flex-col justify-between px-5 py-8">
      <div className="pointer-events-none fixed -left-24 -top-24 h-72 w-72 rounded-full bg-neon-lime/10 blur-3xl" />
      <div className="pointer-events-none fixed -bottom-24 -right-24 h-72 w-72 rounded-full bg-neon-violet/15 blur-3xl" />

      <div className="relative z-10">
        <div className="flex items-center gap-2.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-neon-lime text-xl font-black text-ink-950 shadow-glow">
            Z
          </div>
          <div>
            <h1 className="text-[22px] font-black tracking-tight text-white">ZOTO</h1>
            <p className="text-[11px] text-slate-500">Ruang Meeting · multi-model AI</p>
          </div>
        </div>

        <div className="mt-10 space-y-3">
          <Feature title="Satu ruang, banyak model" body="Tag @model-1, @model-2, dst. Hasil kerja satu model langsung diteruskan ke model berikutnya." />
          <Feature title="Rantai kerja otomatis" body="Ide → voice over → video → rakit. Sekali kirim, semua jalan berurutan." />
          <Feature title="Secrets di perangkat" body="API key, base URL, dan token GitHub tersimpan lokal & terenkripsi." />
        </div>
      </div>

      <div className="relative z-10 mt-10 space-y-2.5">
        <button
          onClick={onGoogle}
          className="flex w-full items-center justify-center gap-3 rounded-xl border border-white/10 bg-white py-3.5 text-[14px] font-semibold text-[#1f1f1f] transition active:scale-[.99]"
        >
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
          </svg>
          Masuk dengan Google
        </button>

        <button
          onClick={onLocal}
          className="btn-ghost w-full py-3.5 text-[13.5px]"
        >
          Lanjut tanpa akun (lokal)
        </button>

        <p className="pt-1 text-center text-[10.5px] leading-relaxed text-slate-600">
          {isNative ? `Native bridge aktif · ${platform}` : `Mode web · ${platform}`}
          <br />
          ZOTO tidak mengirim secrets ke server mana pun.
          {isNative && (
            <>
              <br />
              Google butuh akun Google aktif di perangkat. Kalau gagal, pakai mode lokal.
            </>
          )}
        </p>
      </div>

      {children}
    </div>
  );
}

function Feature({ title, body }: { title: string; body: string }) {
  return (
    <div className="card p-3.5">
      <p className="text-[13px] font-semibold text-white">{title}</p>
      <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-400">{body}</p>
    </div>
  );
}
