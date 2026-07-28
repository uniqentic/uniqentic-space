"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Minus,
  Maximize2,
  Paperclip,
  Clock,
  FileText,
  PenLine,
  Send,
  ChevronDown,
} from "lucide-react";
import { useAppStore } from "@/lib/store";

export default function ComposeModal() {
  const { composeOpen, setComposeOpen, mailboxes } = useAppStore();
  const [from, setFrom] = useState(mailboxes[0]?.id || "");
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [bcc, setBcc] = useState("");
  const [showCc, setShowCc] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  const handleSend = () => {
    setSending(true);
    setTimeout(() => {
      setSending(false);
      setTo("");
      setCc("");
      setBcc("");
      setSubject("");
      setBody("");
      setComposeOpen(false);
    }, 1500);
  };

  return (
    <AnimatePresence>
      {composeOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
          onClick={() => setComposeOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="glass glass-edge rounded-2xl w-full max-w-2xl shadow-2xl shadow-blue-500/10"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-border/30">
              <h3 className="text-sm font-semibold text-white">New Message</h3>
              <div className="flex items-center gap-1">
                <button className="p-1.5 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass">
                  <Minus size={14} />
                </button>
                <button className="p-1.5 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass">
                  <Maximize2 size={14} />
                </button>
                <button
                  onClick={() => setComposeOpen(false)}
                  className="p-1.5 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {/* Form */}
            <div className="px-5 py-3 space-y-0">
              {/* From */}
              <div className="flex items-center gap-3 py-2 border-b border-border/20">
                <span className="text-xs text-muted w-12">From</span>
                <div className="relative flex-1">
                  <select
                    value={from}
                    onChange={(e) => setFrom(e.target.value)}
                    className="w-full bg-transparent text-sm text-white outline-none appearance-none cursor-pointer"
                  >
                    {mailboxes.map((mb) => (
                      <option key={mb.id} value={mb.id} className="bg-surface">
                        {mb.email}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={12} className="absolute right-0 top-1/2 -translate-y-1/2 text-muted" />
                </div>
              </div>

              {/* To */}
              <div className="flex items-center gap-3 py-2 border-b border-border/20">
                <span className="text-xs text-muted w-12">To</span>
                <input
                  type="text"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  placeholder="Recipients"
                  className="flex-1 bg-transparent text-sm text-white outline-none placeholder-muted/50"
                />
                <button
                  onClick={() => setShowCc(!showCc)}
                  className="text-[10px] text-blue-400 hover:text-blue-300"
                >
                  {showCc ? "Hide CC" : "CC / BCC"}
                </button>
              </div>

              {/* CC / BCC */}
              {showCc && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                >
                  <div className="flex items-center gap-3 py-2 border-b border-border/20">
                    <span className="text-xs text-muted w-12">CC</span>
                    <input
                      type="text"
                      value={cc}
                      onChange={(e) => setCc(e.target.value)}
                      placeholder="CC recipients"
                      className="flex-1 bg-transparent text-sm text-white outline-none placeholder-muted/50"
                    />
                  </div>
                  <div className="flex items-center gap-3 py-2 border-b border-border/20">
                    <span className="text-xs text-muted w-12">BCC</span>
                    <input
                      type="text"
                      value={bcc}
                      onChange={(e) => setBcc(e.target.value)}
                      placeholder="BCC recipients"
                      className="flex-1 bg-transparent text-sm text-white outline-none placeholder-muted/50"
                    />
                  </div>
                </motion.div>
              )}

              {/* Subject */}
              <div className="flex items-center gap-3 py-2 border-b border-border/20">
                <span className="text-xs text-muted w-12">Subject</span>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Email subject"
                  className="flex-1 bg-transparent text-sm text-white outline-none placeholder-muted/50"
                />
              </div>

              {/* Body */}
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write your message..."
                className="w-full bg-transparent text-sm text-white placeholder-muted/50 outline-none resize-none min-h-[200px] mt-3"
                rows={8}
              />
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-5 py-3 border-t border-border/30">
              <div className="flex items-center gap-1">
                <button className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass">
                  <Paperclip size={16} />
                </button>
                <button className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass">
                  <Clock size={16} />
                </button>
                <button className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass">
                  <FileText size={16} />
                </button>
                <button className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass">
                  <PenLine size={16} />
                </button>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[10px] text-muted/50">Draft auto-saved</span>
                <button
                  onClick={handleSend}
                  disabled={sending}
                  className="flex items-center gap-2 px-5 py-2 brand-gradient rounded-xl text-white text-sm font-semibold shadow-lg shadow-blue-500/20 disabled:opacity-60 transition-glass"
                >
                  {sending ? (
                    <>
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                      >
                        <Send size={14} />
                      </motion.div>
                      Sending…
                    </>
                  ) : (
                    <>
                      <Send size={14} />
                      Send
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
