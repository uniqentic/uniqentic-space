"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Inbox,
  Star,
  Send,
  FileText,
  Settings,
  Plus,
  Key,
  MailPlus,
  ArrowRight,
  LogOut,
  Users,
  RefreshCw,
  Archive,
  Trash2,
} from "lucide-react";
import { useAppStore } from "@/lib/store";

interface Command {
  id: string;
  label: string;
  icon: React.ReactNode;
  shortcut?: string;
  action: () => void;
  category: "navigation" | "action";
}

export default function CommandPalette() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setActiveNav,
    setComposeOpen,
    setSettingsOpen,
    logout,
    refreshMessages,
  } = useAppStore();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const commands: Command[] = [
    {
      id: "nav-inbox",
      label: "Go to Inbox",
      icon: <Inbox size={16} />,
      shortcut: "G I",
      category: "navigation",
      action: () => { setActiveNav("inbox"); setCommandPaletteOpen(false); },
    },
    {
      id: "nav-starred",
      label: "Go to Starred",
      icon: <Star size={16} />,
      shortcut: "G S",
      category: "navigation",
      action: () => { setActiveNav("starred"); setCommandPaletteOpen(false); },
    },
    {
      id: "nav-sent",
      label: "Go to Sent",
      icon: <Send size={16} />,
      shortcut: "G E",
      category: "navigation",
      action: () => { setActiveNav("sent"); setCommandPaletteOpen(false); },
    },
    {
      id: "nav-drafts",
      label: "Go to Drafts",
      icon: <FileText size={16} />,
      shortcut: "G D",
      category: "navigation",
      action: () => { setActiveNav("drafts"); setCommandPaletteOpen(false); },
    },
    {
      id: "nav-settings",
      label: "Open Settings",
      icon: <Settings size={16} />,
      shortcut: "G T",
      category: "navigation",
      action: () => { setSettingsOpen(true); setCommandPaletteOpen(false); },
    },
    {
      id: "act-compose",
      label: "Compose New Email",
      icon: <Plus size={16} />,
      shortcut: "C",
      category: "action",
      action: () => { setComposeOpen(true); setCommandPaletteOpen(false); },
    },
    {
      id: "act-add-mailbox",
      label: "Add Mailbox",
      icon: <MailPlus size={16} />,
      category: "action",
      action: () => { setSettingsOpen(true); setCommandPaletteOpen(false); },
    },
    {
      id: "act-api-key",
      label: "Manage API Keys",
      icon: <Key size={16} />,
      category: "action",
      action: () => { setSettingsOpen(true); setCommandPaletteOpen(false); },
    },
    {
      id: "act-team",
      label: "Manage Team & Invites",
      icon: <Users size={16} />,
      category: "action",
      action: () => { setSettingsOpen(true); setCommandPaletteOpen(false); },
    },
    {
      id: "act-refresh",
      label: "Refresh Messages",
      icon: <RefreshCw size={16} />,
      category: "action",
      action: () => { refreshMessages(); setCommandPaletteOpen(false); },
    },
    {
      id: "act-logout",
      label: "Sign Out",
      icon: <LogOut size={16} />,
      shortcut: "⌘⇧Q",
      category: "action",
      action: () => { logout(); setCommandPaletteOpen(false); },
    },
  ];

  const filtered = commands.filter((c) =>
    c.label.toLowerCase().includes(query.toLowerCase())
  );

  // Reset selection when query changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [commandPaletteOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      }
      if (e.key === "Escape" && commandPaletteOpen) {
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  const handleSelect = (cmd: Command) => {
    cmd.action();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => Math.min(prev + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter" && filtered.length > 0) {
      handleSelect(filtered[selectedIndex]);
    }
  };

  // Scroll selected item into view
  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-index="${selectedIndex}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  return (
    <AnimatePresence>
      {commandPaletteOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-start justify-center pt-[20vh] bg-black/40 backdrop-blur-sm"
          onClick={() => setCommandPaletteOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -10 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="glass glass-edge rounded-2xl w-full max-w-xl shadow-2xl shadow-blue-500/10 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Search Input */}
            <div className="flex items-center gap-3 px-4 py-3 border-b border-border/30">
              <Search size={18} className="text-muted" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a command or search…"
                className="flex-1 bg-transparent text-sm text-white outline-none placeholder-muted/50"
                onKeyDown={handleInputKeyDown}
              />
              <kbd className="text-[10px] text-muted/50 bg-white/[0.06] px-1.5 py-0.5 rounded font-mono">
                ESC
              </kbd>
            </div>

            {/* Commands List */}
            <div ref={listRef} className="max-h-[300px] overflow-y-auto py-2">
              {filtered.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-muted">
                  No commands found
                </div>
              ) : (
                <>
                  {["navigation", "action"].map((category) => {
                    const items = filtered.filter((c) => c.category === category);
                    if (items.length === 0) return null;
                    return (
                      <div key={category}>
                        <div className="px-4 py-1.5 text-[10px] uppercase tracking-wider text-muted/50 font-medium">
                          {category === "navigation" ? "Navigation" : "Actions"}
                        </div>
                        {items.map((cmd, idx) => {
                          const globalIdx = filtered.indexOf(cmd);
                          const isSelected = globalIdx === selectedIndex;
                          return (
                            <button
                              key={cmd.id}
                              data-index={globalIdx}
                              onClick={() => handleSelect(cmd)}
                              onMouseEnter={() => setSelectedIndex(globalIdx)}
                              className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-glass ${
                                isSelected
                                  ? "text-white bg-white/[0.06]"
                                  : "text-muted hover:text-white hover:bg-white/[0.04]"
                              }`}
                            >
                              <span className={isSelected ? "text-blue-400" : "text-muted/60"}>{cmd.icon}</span>
                              <span className="flex-1 text-left">{cmd.label}</span>
                              {cmd.shortcut && (
                                <kbd className="text-[10px] text-muted/40 bg-white/[0.04] px-1.5 py-0.5 rounded font-mono">
                                  {cmd.shortcut}
                                </kbd>
                              )}
                              <ArrowRight size={12} className={isSelected ? "text-blue-400" : "text-muted/30"} />
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
