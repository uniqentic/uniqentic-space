"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Copy,
  Trash2,
  Eye,
  EyeOff,
  AlertTriangle,
  Check,
  X,
  Key,
} from "lucide-react";
import { mockApiKeys } from "@/lib/mock-data";
import { ApiKey } from "@/lib/types";

const scopeColors: Record<string, string> = {
  read: "bg-blue-500/15 text-blue-300 border-blue-500/20",
  send: "bg-emerald-500/15 text-emerald-300 border-emerald-500/20",
  "manage-mailboxes": "bg-violet-500/15 text-violet-300 border-violet-500/20",
  admin: "bg-amber-500/15 text-amber-300 border-amber-500/20",
};

export default function ApiKeySettings() {
  const [keys, setKeys] = useState<ApiKey[]>(mockApiKeys);
  const [showCreate, setShowCreate] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");
  const [newKeyScopes, setNewKeyScopes] = useState<string[]>(["read"]);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const allScopes = ["read", "send", "manage-mailboxes", "admin"];

  const handleCreate = () => {
    if (!newKeyName.trim()) return;
    const newKey: ApiKey = {
      id: `key-${Date.now()}`,
      name: newKeyName,
      scopes: newKeyScopes as ApiKey["scopes"],
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
      prefix: `usp_${newKeyScopes[0]}_...${Math.random().toString(36).slice(2, 6)}`,
    };
    setKeys([...keys, newKey]);
    setRevealedKey(newKey.id);
    setNewKeyName("");
    setNewKeyScopes(["read"]);
    setShowCreate(false);
  };

  const handleCopy = () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRevoke = (id: string) => {
    setKeys(keys.filter((k) => k.id !== id));
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-base font-semibold text-white">API Keys</h3>
          <p className="text-xs text-muted mt-1">
            Generate scoped keys to automate the platform externally
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2 brand-gradient rounded-xl text-white text-sm font-semibold shadow-lg shadow-blue-500/20"
        >
          <Plus size={16} />
          Generate New Key
        </button>
      </div>

      {/* Create Form */}
      <AnimatePresence>
        {showCreate && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden mb-6"
          >
            <div className="glass-subtle glass-edge rounded-2xl p-6">
              <h4 className="text-sm font-semibold text-white mb-4">Generate New API Key</h4>
              <div className="mb-4">
                <label className="text-xs text-muted block mb-1">Key Name</label>
                <input
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  className="w-full bg-white/[0.04] border border-border/50 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-blue-500/50 transition-colors"
                  placeholder="e.g. Production API"
                />
              </div>
              <div className="mb-4">
                <label className="text-xs text-muted block mb-2">Scopes</label>
                <div className="flex flex-wrap gap-2">
                  {allScopes.map((scope) => (
                    <button
                      key={scope}
                      onClick={() =>
                        setNewKeyScopes(
                          newKeyScopes.includes(scope)
                            ? newKeyScopes.filter((s) => s !== scope)
                            : [...newKeyScopes, scope]
                        )
                      }
                      className={`text-xs px-3 py-1.5 rounded-lg border transition-glass ${
                        newKeyScopes.includes(scope)
                          ? "brand-gradient text-white border-transparent"
                          : "bg-white/[0.04] text-muted border-border/50 hover:border-white/10"
                      }`}
                    >
                      {scope}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={handleCreate}
                  className="flex items-center gap-2 px-4 py-2 brand-gradient rounded-xl text-white text-sm font-semibold"
                >
                  <Key size={14} />
                  Generate Key
                </button>
                <button
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-xl text-sm text-muted hover:text-white hover:bg-white/[0.04] transition-glass"
                >
                  Cancel
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Revealed Key */}
      <AnimatePresence>
        {revealedKey && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden mb-6"
          >
            <div className="glass-subtle glass-edge rounded-2xl p-6 border border-amber-500/20">
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle size={16} className="text-amber-400" />
                <span className="text-sm font-semibold text-amber-400">
                  Copy this key now — it will not be shown again
                </span>
              </div>
              <div className="flex items-center gap-2 bg-white/[0.04] rounded-xl px-4 py-3 mt-2">
                <code className="flex-1 text-sm text-white font-mono">
                  usp_live_sk_a8f2c3d1e4b5f6a7c8d9e0f1a2b3c4d5
                </code>
                <button
                  onClick={handleCopy}
                  className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass"
                >
                  {copied ? (
                    <Check size={14} className="text-emerald-400" />
                  ) : (
                    <Copy size={14} />
                  )}
                </button>
              </div>
              <button
                onClick={() => setRevealedKey(null)}
                className="mt-3 text-xs text-muted hover:text-white transition-colors"
              >
                I&apos;ve saved my key — dismiss
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Key List */}
      <div className="space-y-3">
        {keys.map((key) => (
          <motion.div
            key={key.id}
            layout
            className="glass-subtle glass-edge rounded-2xl p-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-white">{key.name}</span>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <code className="text-xs text-muted font-mono">{key.prefix}</code>
                </div>
                <div className="flex items-center gap-1.5 mt-2">
                  {key.scopes.map((scope) => (
                    <span
                      key={scope}
                      className={`text-[10px] px-2 py-0.5 rounded-full border ${
                        scopeColors[scope] || "bg-white/5 text-muted border-white/10"
                      }`}
                    >
                      {scope}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-3 mt-2 text-[10px] text-muted/50">
                  <span>Created {new Date(key.createdAt).toLocaleDateString()}</span>
                  <span>·</span>
                  <span>Last used {key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleDateString() : "never"}</span>
                </div>
              </div>
              <button
                onClick={() => handleRevoke(key.id)}
                className="p-2 rounded-lg text-muted hover:text-red-400 hover:bg-red-500/10 transition-glass"
                title="Revoke key"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
