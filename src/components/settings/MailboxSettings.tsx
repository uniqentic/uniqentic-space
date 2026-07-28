"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Pencil,
  Trash2,
  Wifi,
  WifiOff,
  RefreshCw,
  ChevronDown,
  X,
  Check,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { Mailbox } from "@/lib/types";

function StatusBadge({ status }: { status: Mailbox["status"] }) {
  const config: Record<string, { label: string; color: string }> = {
    synced: { label: "Synced", color: "text-emerald-400 bg-emerald-500/10" },
    syncing: { label: "Syncing", color: "text-amber-400 bg-amber-500/10" },
    "needs-reauth": { label: "Needs Re-auth", color: "text-orange-400 bg-orange-500/10" },
    error: { label: "Error", color: "text-red-400 bg-red-500/10" },
  };
  const c = config[status] || config.error;
  return (
    <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${c.color}`}>
      {c.label}
    </span>
  );
}

export default function MailboxSettings() {
  const { mailboxes } = useAppStore();
  const [showAddForm, setShowAddForm] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);

  const handleTest = (id: string) => {
    setTesting(id);
    setTimeout(() => setTesting(null), 2000);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-base font-semibold text-white">Connected Mailboxes</h3>
          <p className="text-xs text-muted mt-1">
            Manage your IMAP/SMTP mailbox connections
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="flex items-center gap-2 px-4 py-2 brand-gradient rounded-xl text-white text-sm font-semibold shadow-lg shadow-blue-500/20"
        >
          <Plus size={16} />
          Add Mailbox
        </button>
      </div>

      {/* Add Mailbox Form */}
      <AnimatePresence>
        {showAddForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden mb-6"
          >
            <div className="glass-subtle glass-edge rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-sm font-semibold text-white">Add New Mailbox</h4>
                <button
                  onClick={() => setShowAddForm(false)}
                  className="p-1.5 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-muted block mb-1">Display Name</label>
                  <input
                    className="w-full bg-white/[0.04] border border-border/50 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-blue-500/50 transition-colors"
                    placeholder="e.g. Sales — Priya"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted block mb-1">Email Address</label>
                  <input
                    className="w-full bg-white/[0.04] border border-border/50 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-blue-500/50 transition-colors"
                    placeholder="priya@company.com"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted block mb-1">Auth Type</label>
                  <select className="w-full bg-white/[0.04] border border-border/50 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-blue-500/50 transition-colors appearance-none">
                    <option value="password" className="bg-surface">Password</option>
                    <option value="app_password" className="bg-surface">App Password</option>
                    <option value="oauth2" className="bg-surface">OAuth2</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-muted block mb-1">Password</label>
                  <input
                    type="password"
                    className="w-full bg-white/[0.04] border border-border/50 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-blue-500/50 transition-colors"
                    placeholder="••••••••"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted block mb-1">IMAP Host</label>
                  <input
                    className="w-full bg-white/[0.04] border border-border/50 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-blue-500/50 transition-colors"
                    placeholder="imap.gmail.com"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted block mb-1">IMAP Port</label>
                  <input
                    className="w-full bg-white/[0.04] border border-border/50 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-blue-500/50 transition-colors"
                    placeholder="993"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted block mb-1">SMTP Host</label>
                  <input
                    className="w-full bg-white/[0.04] border border-border/50 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-blue-500/50 transition-colors"
                    placeholder="smtp.gmail.com"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted block mb-1">SMTP Port</label>
                  <input
                    className="w-full bg-white/[0.04] border border-border/50 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-blue-500/50 transition-colors"
                    placeholder="465"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3 mt-4">
                <button className="flex items-center gap-2 px-4 py-2 brand-gradient rounded-xl text-white text-sm font-semibold">
                  <Check size={14} />
                  Add Mailbox
                </button>
                <button
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2 rounded-xl text-sm text-muted hover:text-white hover:bg-white/[0.04] transition-glass"
                >
                  Cancel
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mailbox List */}
      <div className="space-y-3">
        {mailboxes.map((mb) => (
          <motion.div
            key={mb.id}
            layout
            className="glass-subtle glass-edge rounded-2xl p-4"
          >
            <div className="flex items-center gap-4">
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold text-white shrink-0"
                style={{ background: mb.color }}
              >
                {mb.displayName[0]}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-white">{mb.displayName}</span>
                  <StatusBadge status={mb.status} />
                </div>
                <p className="text-xs text-muted mt-0.5">{mb.email}</p>
                <p className="text-[10px] text-muted/50 mt-0.5">
                  {mb.provider} · IMAP {mb.imapHost} · SMTP {mb.smtpHost}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleTest(mb.id)}
                  className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass"
                  title="Test connection"
                >
                  {testing === mb.id ? (
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                    >
                      <RefreshCw size={14} />
                    </motion.div>
                  ) : mb.status === "synced" ? (
                    <Wifi size={14} className="text-emerald-400" />
                  ) : (
                    <WifiOff size={14} className="text-orange-400" />
                  )}
                </button>
                <button className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass">
                  <Pencil size={14} />
                </button>
                <button className="p-2 rounded-lg text-muted hover:text-red-400 hover:bg-red-500/10 transition-glass">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
