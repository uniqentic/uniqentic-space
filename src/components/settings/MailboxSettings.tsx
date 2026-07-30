"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Trash2,
  Wifi,
  WifiOff,
  RefreshCw,
  X,
  Check,
  AlertCircle,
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
  const { mailboxes, createMailbox, deleteMailbox, testMailboxConnection } = useAppStore();
  const [showAddForm, setShowAddForm] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ id: string; imapOk: boolean; smtpOk: boolean; error?: string } | null>(null);
  const [creating, setCreating] = useState(false);
  const [creatingError, setCreatingError] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [deletingError, setDeletingError] = useState("");

  // Form state
  const [form, setForm] = useState({
    displayName: "",
    email: "",
    authType: "PASSWORD",
    password: "",
    imapHost: "",
    imapPort: "993",
    smtpHost: "",
    smtpPort: "465",
  });

  const handleTest = async (id: string) => {
    setTesting(id);
    setTestResult(null);
    try {
      const result = await testMailboxConnection(id);
      setTestResult({ id, ...result });
    } catch (err: any) {
      setTestResult({ id, imapOk: false, smtpOk: false, error: err.message });
    }
    setTesting(null);
  };

  const handleCreate = async () => {
    if (!form.displayName || !form.email || !form.imapHost || !form.smtpHost) return;
    setCreating(true);
    setCreatingError("");
    try {
      await createMailbox({
        displayName: form.displayName,
        email: form.email,
        authType: form.authType,
        password: form.password,
        imapHost: form.imapHost,
        imapPort: parseInt(form.imapPort) || 993,
        smtpHost: form.smtpHost,
        smtpPort: parseInt(form.smtpPort) || 465,
      });
      setForm({ displayName: "", email: "", authType: "PASSWORD", password: "", imapHost: "", imapPort: "993", smtpHost: "", smtpPort: "465" });
      setShowAddForm(false);
    } catch (err: any) {
      setCreatingError(err.message || "Failed to create mailbox");
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    const confirmed = window.confirm('Are you sure you want to delete this mailbox? All messages will be lost.');
    if (!confirmed) return;
    setDeleting(id);
    setDeletingError("");
    try {
      await deleteMailbox(id);
    } catch (err: any) {
      setDeletingError(err.message || "Failed to delete mailbox");
    } finally {
      setDeleting(null);
    }
  };

  const handleReauth = (mb: Mailbox) => {
    setShowAddForm(true);
    setForm({
      displayName: mb.displayName,
      email: mb.email,
      authType: "PASSWORD",
      password: "",
      imapHost: mb.imapHost,
      imapPort: "993",
      smtpHost: mb.smtpHost,
      smtpPort: "465",
    });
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
                    value={form.displayName}
                    onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                    className="w-full bg-white/[0.04] border border-border/50 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-blue-500/50 transition-colors"
                    placeholder="e.g. Sales — Priya"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted block mb-1">Email Address</label>
                  <input
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full bg-white/[0.04] border border-border/50 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-blue-500/50 transition-colors"
                    placeholder="priya@company.com"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted block mb-1">Auth Type</label>
                  <select
                    value={form.authType}
                    onChange={(e) => setForm({ ...form, authType: e.target.value })}
                    className="w-full bg-white/[0.04] border border-border/50 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-blue-500/50 transition-colors appearance-none"
                  >
                    <option value="PASSWORD" className="bg-surface">Password</option>
                    <option value="APP_PASSWORD" className="bg-surface">App Password</option>
                    <option value="OAUTH2" className="bg-surface">OAuth2</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-muted block mb-1">Password</label>
                  <input
                    type="password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full bg-white/[0.04] border border-border/50 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-blue-500/50 transition-colors"
                    placeholder="••••••••"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted block mb-1">IMAP Host</label>
                  <input
                    value={form.imapHost}
                    onChange={(e) => setForm({ ...form, imapHost: e.target.value })}
                    className="w-full bg-white/[0.04] border border-border/50 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-blue-500/50 transition-colors"
                    placeholder="imap.gmail.com"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted block mb-1">IMAP Port</label>
                  <input
                    value={form.imapPort}
                    onChange={(e) => setForm({ ...form, imapPort: e.target.value })}
                    className="w-full bg-white/[0.04] border border-border/50 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-blue-500/50 transition-colors"
                    placeholder="993"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted block mb-1">SMTP Host</label>
                  <input
                    value={form.smtpHost}
                    onChange={(e) => setForm({ ...form, smtpHost: e.target.value })}
                    className="w-full bg-white/[0.04] border border-border/50 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-blue-500/50 transition-colors"
                    placeholder="smtp.gmail.com"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted block mb-1">SMTP Port</label>
                  <input
                    value={form.smtpPort}
                    onChange={(e) => setForm({ ...form, smtpPort: e.target.value })}
                    className="w-full bg-white/[0.04] border border-border/50 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-blue-500/50 transition-colors"
                    placeholder="465"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3 mt-4">
                <button
                  onClick={handleCreate}
                  disabled={creating}
                  className="flex items-center gap-2 px-4 py-2 brand-gradient rounded-xl text-white text-sm font-semibold disabled:opacity-60"
                >
                  <Check size={14} />
                  {creating ? "Adding..." : "Add Mailbox"}
                </button>
                <button
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2 rounded-xl text-sm text-muted hover:text-white hover:bg-white/[0.04] transition-glass"
                >
                  Cancel
                </button>
              </div>
              {creatingError && (
                <p className="text-xs text-red-400 mt-3 flex items-center gap-1">
                  <AlertCircle size={12} />
                  {creatingError}
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mailbox List */}
      {deletingError && (
        <p className="text-xs text-red-400 mb-3 flex items-center gap-1">
          <AlertCircle size={12} />
          {deletingError}
        </p>
      )}
      <div className="space-y-3">
        {mailboxes.length === 0 && (
          <div className="text-center py-12">
            <p className="text-sm text-muted">No mailboxes connected yet. Add one to get started.</p>
          </div>
        )}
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
                {mb.status === "needs-reauth" && (
                  <button
                    onClick={() => handleReauth(mb)}
                    className="p-2 rounded-lg text-orange-400 hover:text-orange-300 hover:bg-orange-500/10 transition-glass"
                    title="Re-authenticate"
                  >
                    <RefreshCw size={14} />
                  </button>
                )}
                <button
                  onClick={() => handleDelete(mb.id)}
                  disabled={deleting === mb.id}
                  className="p-2 rounded-lg text-muted hover:text-red-400 hover:bg-red-500/10 transition-glass disabled:opacity-60"
                  title="Delete mailbox"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
            {/* Test result */}
            {testResult && testResult.id === mb.id && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="mt-3 pt-3 border-t border-border/30"
              >
                <div className="flex items-center gap-3 text-xs">
                  <span className={testResult.imapOk ? "text-emerald-400" : "text-red-400"}>
                    IMAP: {testResult.imapOk ? "✓ Connected" : "✗ Failed"}
                  </span>
                  <span className={testResult.smtpOk ? "text-emerald-400" : "text-red-400"}>
                    SMTP: {testResult.smtpOk ? "✓ Connected" : "✗ Failed"}
                  </span>
                  {testResult.error && (
                    <span className="flex items-center gap-1 text-red-400">
                      <AlertCircle size={12} />
                      {testResult.error}
                    </span>
                  )}
                </div>
              </motion.div>
            )}
          </motion.div>
        ))}
      </div>
    </div>
  );
}
