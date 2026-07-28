"use client";

import { useState } from "react";
import {
  Server,
  CheckCircle2,
  XCircle,
  Copy,
  ExternalLink,
  Terminal,
  Zap,
} from "lucide-react";

const mcpTools = [
  { name: "list_mailboxes", desc: "List all connected mailboxes" },
  { name: "get_messages", desc: "Get messages from a mailbox folder" },
  { name: "get_message", desc: "Get a single message by ID" },
  { name: "search_messages", desc: "Search messages across mailboxes" },
  { name: "send_email", desc: "Send an email from a connected mailbox" },
  { name: "reply_to_message", desc: "Reply to an existing message" },
  { name: "move_message", desc: "Move a message to another folder" },
  { name: "mark_message", desc: "Mark a message as read/unread" },
  { name: "delete_message", desc: "Delete a message" },
  { name: "create_label", desc: "Create a new label for a mailbox" },
  { name: "apply_label", desc: "Apply a label to a message" },
  { name: "bulk_import_mailboxes", desc: "Bulk import mailboxes from XLSX" },
  { name: "get_mailbox_health", desc: "Get connection health for a mailbox" },
];

export default function McpSettings() {
  const [connected, setConnected] = useState(true);
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div>
      <div className="mb-6">
        <h3 className="text-base font-semibold text-white">MCP Server</h3>
        <p className="text-xs text-muted mt-1">
          Allow AI agents to manage mail on your behalf via MCP
        </p>
      </div>

      {/* Connection Status */}
      <div className="glass-subtle glass-edge rounded-2xl p-6 mb-6">
        <div className="flex items-center gap-4">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center ${
              connected ? "bg-emerald-500/10" : "bg-red-500/10"
            }`}
          >
            {connected ? (
              <CheckCircle2 size={24} className="text-emerald-400" />
            ) : (
              <XCircle size={24} className="text-red-400" />
            )}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white">
                MCP Server {connected ? "Connected" : "Disconnected"}
              </span>
              <span
                className={`w-2 h-2 rounded-full ${
                  connected ? "bg-emerald-400 animate-pulse-dot" : "bg-red-400"
                }`}
              />
            </div>
            <div className="flex items-center gap-2 mt-1">
              <code className="text-xs text-muted font-mono">mcp.uniqentic.space:3001</code>
              <span className="text-[10px] text-muted/50">· v1.0.0</span>
            </div>
          </div>
          <button
            onClick={() => setConnected(!connected)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-glass ${
              connected
                ? "bg-red-500/10 text-red-400 hover:bg-red-500/20"
                : "bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20"
            }`}
          >
            {connected ? "Disconnect" : "Connect"}
          </button>
        </div>
      </div>

      {/* Tool List */}
      <div className="mb-6">
        <h4 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
          <Zap size={14} className="text-blue-400" />
          Available Tools ({mcpTools.length})
        </h4>
        <div className="grid grid-cols-2 gap-2">
          {mcpTools.map((tool) => (
            <div
              key={tool.name}
              className="glass-subtle rounded-xl px-3 py-2.5 flex items-start gap-2"
            >
              <Terminal size={12} className="text-blue-400 mt-0.5 shrink-0" />
              <div>
                <code className="text-xs text-white font-mono">{tool.name}</code>
                <p className="text-[10px] text-muted mt-0.5">{tool.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Connection Instructions */}
      <div className="glass-subtle glass-edge rounded-2xl p-6">
        <h4 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
          <ExternalLink size={14} className="text-blue-400" />
          Connection Instructions
        </h4>
        <div className="bg-white/[0.03] rounded-xl p-4 font-mono text-xs text-muted overflow-x-auto">
          <pre>{`{
  "mcpServers": {
    "uniqentic-space": {
      "command": "npx",
      "args": [
        "@uniqentic/mcp-server",
        "--api-key", "usp_live_sk_..."
      ]
    }
  }
}`}</pre>
        </div>
        <div className="flex items-center gap-2 mt-3">
          <button
            onClick={handleCopy}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-muted hover:text-white hover:bg-white/[0.06] transition-glass"
          >
            {copied ? <CheckCircle2 size={12} className="text-emerald-400" /> : <Copy size={12} />}
            {copied ? "Copied!" : "Copy config"}
          </button>
          <span className="text-[10px] text-muted/50">
            Uses the same API key authentication as the REST API
          </span>
        </div>
      </div>
    </div>
  );
}
