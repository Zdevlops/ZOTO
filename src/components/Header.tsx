import { useState } from "react";
import { bridge } from "../lib/bridge";
import type { UserProfile } from "../lib/types";

export default function Header({
  user,
  platform,
  onOpenSettings,
  onSignOut,
  onExport,
  onClear,
  messageCount,
}: {
  user: UserProfile;
  platform: string;
  onOpenSettings: () => void;
  onSignOut: () => void;
  onExport: () => void;
  onClear: () => void;
  messageCount: number;
}) {
  const [menu, setMenu] = useState(false);

  return (
    <header className="safe-top sticky top-0 z-40 border-b border-ink-800/80 bg-ink-950/80 backdrop-blur-xl">
      <div className="flex items-center gap-2.5 px-3.5 py-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-neon-lime text-[15px] font-black text-ink-950 shadow-glow">
          Z
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] font-bold leading-tight tracking-tight text-white">
            ZOTO
            <span className="ml-1.5 text-[11px] font-medium text-slate-500">ruang meeting</span>
          </h1>
          <p className="truncate text-[10.5px] text-slate-500">
            {user.name} · {platform} · {messageCount} pesan
          </p>
        </div>

        <button
          onClick={() => setMenu((v) => !v)}
          className="flex h-9 items-center gap-2 rounded-xl border border-ink-700 bg-ink-850 px-2.5"
        >
          {user.picture ? (
            <img src={user.picture} alt="" className="h-5 w-5 rounded-full object-cover" />
          ) : (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-neon-violet/25 text-[10px] font-bold text-neon-violet">
              {(user.name || "?").slice(0, 1).toUpperCase()}
            </span>
          )}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>

        <button
          onClick={onOpenSettings}
          aria-label="Pengaturan"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-ink-700 bg-ink-850 text-slate-300 active:scale-95"
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      </div>

      {menu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} />
          <div className="animate-fade-in absolute right-3 top-full z-50 mt-1 w-64 overflow-hidden rounded-xl border border-ink-700 bg-ink-850 shadow-2xl">
            <div className="border-b border-ink-700 px-3.5 py-3">
              <p className="truncate text-[13px] font-semibold text-white">{user.name}</p>
              <p className="truncate text-[11px] text-slate-500">
                {user.local ? "Akun lokal (tanpa Google)" : user.email || "Google"}
              </p>
            </div>
            <MenuItem
              label="Ekspor transkrip ke GitHub"
              onClick={() => {
                setMenu(false);
                onExport();
              }}
            />
            <MenuItem
              label="Bersihkan percakapan"
              onClick={() => {
                setMenu(false);
                onClear();
              }}
            />
            <MenuItem
              label="Putus akun"
              danger
              onClick={() => {
                setMenu(false);
                onSignOut();
              }}
            />
          </div>
        </>
      )}
    </header>
  );
}

function MenuItem({ label, danger, onClick }: { label: string; danger?: boolean; onClick: () => void }) {
  return (
    <button
      onClick={() => {
        bridge.vibrate(8);
        onClick();
      }}
      className={`block w-full px-3.5 py-3 text-left text-[13px] transition hover:bg-ink-700/60 ${
        danger ? "text-rose-400" : "text-slate-200"
      }`}
    >
      {label}
    </button>
  );
}
