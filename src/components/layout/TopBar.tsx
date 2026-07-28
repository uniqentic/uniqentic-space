"use client";

import { Search, Bell, Settings, LogOut } from "lucide-react";
import { useAppStore } from "@/lib/store";

export default function TopBar() {
  const {
    setCommandPaletteOpen,
    setSettingsOpen,
    activeNav,
    activeMailboxId,
    mailboxes,
    user,
    logout,
  } = useAppStore();

  const activeMailbox = mailboxes.find((m) => m.id === activeMailboxId);
  const title = activeMailbox
    ? activeMailbox.displayName
    : activeNav === "inbox"
    ? "All Inboxes"
    : activeNav.charAt(0).toUpperCase() + activeNav.slice(1);

  return (
    <header className="h-14 flex items-center gap-4 px-4 border-b border-border/50 shrink-0">
      {/* Left */}
      <div className="flex items-center gap-3 min-w-[140px]">
        <h1 className="text-sm font-semibold text-white">{title}</h1>
      </div>

      {/* Center - Search */}
      <button
        onClick={() => setCommandPaletteOpen(true)}
        className="flex-1 max-w-xl mx-auto flex items-center gap-2 px-4 py-2 rounded-xl glass-subtle text-muted text-sm hover:text-white transition-glass cursor-pointer"
      >
        <Search size={15} />
        <span>Search across all mailboxes…</span>
        <kbd className="ml-auto text-[10px] bg-white/[0.06] px-1.5 py-0.5 rounded font-mono">
          ⌘K
        </kbd>
      </button>

      {/* Right */}
      <div className="flex items-center gap-2 min-w-[140px] justify-end">
        <button className="relative p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.04] transition-glass">
          <Bell size={18} />
          <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-blue-500" />
        </button>
        <button
          onClick={() => setSettingsOpen(true)}
          className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.04] transition-glass"
        >
          <Settings size={18} />
        </button>
        <button
          onClick={logout}
          className="p-2 rounded-lg text-muted hover:text-red-400 hover:bg-red-500/10 transition-glass"
          title="Sign out"
        >
          <LogOut size={18} />
        </button>
        {user && (
          <div className="flex items-center gap-2 ml-1">
            <div className="w-7 h-7 rounded-full brand-gradient flex items-center justify-center text-white text-[11px] font-semibold">
              {user.name[0]}
            </div>
            <span className="text-xs text-muted hidden lg:block max-w-[100px] truncate">
              {user.name}
            </span>
          </div>
        )}
      </div>
    </header>
  );
}
