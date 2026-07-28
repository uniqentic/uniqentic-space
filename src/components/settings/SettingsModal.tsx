"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Settings2,
  Mailbox,
  Upload,
  Filter,
  PenLine,
  Bell,
  Key,
  Server,
  Palette,
  ShieldCheck,
  Users,
  LogOut,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import MailboxSettings from "./MailboxSettings";
import BulkImport from "./BulkImport";
import ApiKeySettings from "./ApiKeySettings";
import McpSettings from "./McpSettings";
import TeamSettings from "./TeamSettings";

type SectionId =
  | "general"
  | "mailboxes"
  | "bulk-import"
  | "filters"
  | "signatures"
  | "notifications"
  | "api-keys"
  | "mcp"
  | "team"
  | "appearance"
  | "security";

interface NavEntry {
  id: SectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navItems: NavEntry[] = [
  { id: "general", label: "General", icon: Settings2 },
  { id: "mailboxes", label: "Mailboxes", icon: Mailbox },
  { id: "bulk-import", label: "Bulk Import", icon: Upload },
  { id: "team", label: "Team & Invites", icon: Users },
  { id: "filters", label: "Filters & Rules", icon: Filter },
  { id: "signatures", label: "Signatures", icon: PenLine },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "api-keys", label: "API Keys", icon: Key },
  { id: "mcp", label: "MCP", icon: Server },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "security", label: "Security", icon: ShieldCheck },
];

function PlaceholderSection({ title }: { title: string }) {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="text-center">
        <h3 className="text-lg font-medium text-white">
          {title}
        </h3>
        <p className="mt-2 text-sm text-muted">
          This section is coming soon.
        </p>
      </div>
    </div>
  );
}

function SectionContent({ section }: { section: SectionId }) {
  switch (section) {
    case "mailboxes":
      return <MailboxSettings />;
    case "bulk-import":
      return <BulkImport />;
    case "team":
      return <TeamSettings />;
    case "api-keys":
      return <ApiKeySettings />;
    case "mcp":
      return <McpSettings />;
    default: {
      const item = navItems.find((n) => n.id === section);
      return <PlaceholderSection title={item?.label ?? "Settings"} />;
    }
  }
}

export default function SettingsModal() {
  const settingsOpen = useAppStore((s) => s.settingsOpen);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);
  const logout = useAppStore((s) => s.logout);
  const [activeSection, setActiveSection] = useState<SectionId>("mailboxes");

  const handleClose = useCallback(() => {
    setSettingsOpen(false);
  }, [setSettingsOpen]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") handleClose();
    }
    if (settingsOpen) {
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
  }, [settingsOpen, handleClose]);

  return (
    <AnimatePresence>
      {settingsOpen && (
        <motion.div
          key="settings-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-bg/80 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="glass relative flex h-[90vh] w-[90vw] max-w-[1200px] overflow-hidden rounded-2xl"
          >
            {/* Left sidebar */}
            <aside className="flex w-[240px] flex-col border-r border-border bg-surface/40 p-4">
              <div className="mb-6 flex items-center justify-between">
                <h2 className="brand-gradient-text text-lg font-semibold">
                  Settings
                </h2>
                <button
                  onClick={handleClose}
                  className="rounded-lg p-1.5 text-muted transition-glass hover:bg-white/5 hover:text-white"
                  aria-label="Close settings"
                >
                  <X size={18} />
                </button>
              </div>

              <nav className="flex flex-col gap-1 flex-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveSection(item.id)}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-glass ${
                        isActive
                          ? "bg-blue-500/15 font-medium text-white"
                          : "text-muted hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? "text-blue-400" : ""
                        }`}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Logout */}
              <button
                onClick={logout}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-muted hover:bg-red-500/10 hover:text-red-400 transition-glass mt-2"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Sign Out</span>
              </button>
            </aside>

            {/* Right content area */}
            <main className="flex flex-1 flex-col overflow-hidden">
              <header className="flex items-center border-b border-border px-8 py-4">
                <h1 className="text-xl font-semibold text-white">
                  {navItems.find((n) => n.id === activeSection)?.label}
                </h1>
              </header>
              <div className="flex-1 overflow-y-auto p-8">
                <SectionContent section={activeSection} />
              </div>
            </main>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
