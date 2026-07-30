"use client";

import { useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Copy,
  ExternalLink,
  Server,
} from "lucide-react";
import { useAppStore } from "@/lib/store";

const MCP_SERVER_URL = process.env.NEXT_PUBLIC_MCP_URL ?? "mcp.uniqentic.space:3001";

export default function McpSettings() {
  const [connected, setConnected] = useState(false);
  const [copied, setCopied] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const apiKeys = useAppStore((s) => s.apiKeys);
  const apiKeyPrefix = apiKeys.length > 0 ? apiKeys[0].prefix : "usp_live_sk_...";

  const handleConnect = () => {
    if (connected) {
      setConnected(false);
      return;
    }
    setConnecting(true);
    // Simulate a connection attempt
    setTimeout(() => {
      setConnected(true);
      setConnecting(false);
    }, 1200);
  };

  const handleCopy = async () => {
    const config = JSON.stringify(
      {
        mcpServers: {
          "uniqentic-space": {
            command: "npx",
            args: ["@uniqentic/mcp-server", "--api-key", apiKeyPrefix],
          },
        },
      },
      null,
      2,
    );
    try {
      await navigator.clipboard.writeText(config);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: select text from a temp textarea
      const ta = document.createElement("textarea");
      ta.value = config;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <h3 className="text-base font-semibold text-white">
          Model Context Protocol (MCP)
        </h3>
        <p className="text-xs text-muted mt-1">
          MCP lets AI agents and assistants interact with your Uniqentic Space
          mailboxes programmatically. Connect your preferred AI tool using the
          configuration below to allow it to read, send, and organize mail on
          your behalf.
        </p>
      </div>

      {/* Connection Status */}
      <div className="glass-subtle glass-edge rounded-2xl p-6 mb-6">
        <div className="flex items-center gap-4">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center ${
              connected ? "bg-emerald-500/10" : "bg-white/[0.04]"
            }`}
          >
            {connected ? (
              <CheckCircle2 size={24} className="text-emerald-400" />
            ) : (
              <XCircle size={24} className="text-muted" />
            )}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white">
                MCP Server {connected ? "Connected" : "Disconnected"}
              </span>
              {connected && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse-dot" />
              )}
            </div>
            <div className="flex items-center gap-2 mt-1">
              <code className="text-xs text-muted font-mono">{MCP_SERVER_URL}</code>
            </div>
          </div>
          <button
            onClick={handleConnect}
            disabled={connecting}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-glass disabled:opacity-50 ${
              connected
                ? "bg-red-500/10 text-red-400 hover:bg-red-500/20"
                : "bg-blue-500/15 text-blue-400 hover:bg-blue-500/25"
            }`}
          >
            {connecting ? "Connecting..." : connected ? "Disconnect" : "Connect"}
          </button>
        </div>
      </div>

      {/* Configuration */}
      <div className="glass-subtle glass-edge rounded-2xl p-6">
        <h4 className="text-sm font-semibold text-white mb-1 flex items-center gap-2">
          <ExternalLink size={14} className="text-blue-400" />
          Configuration
        </h4>
        <p className="text-xs text-muted mb-3">
          Add this to your AI tool&apos;s MCP configuration file. The server
          authenticates using your API key.
        </p>

        <div className="bg-white/[0.03] rounded-xl p-4 font-mono text-xs text-muted overflow-x-auto">
          <pre>
{`{
  "mcpServers": {
    "uniqentic-space": {
      "command": "npx",
      "args": [
        "@uniqentic/mcp-server",
        "--api-key", "${apiKeyPrefix}"
      ]
    }
  }
}`}
          </pre>
        </div>

        <div className="flex items-center gap-3 mt-4">
          <button
            onClick={handleCopy}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-muted hover:text-white hover:bg-white/[0.06] transition-glass"
          >
            {copied ? (
              <CheckCircle2 size={12} className="text-emerald-400" />
            ) : (
              <Copy size={12} />
            )}
            {copied ? "Copied!" : "Copy Configuration"}
          </button>
          <span className="text-[10px] text-muted/50">
            Uses the same API key authentication as the REST API
          </span>
        </div>
      </div>
    </div>
  );
}
