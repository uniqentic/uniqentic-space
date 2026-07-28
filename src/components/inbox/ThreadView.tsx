"use client";

import { motion, AnimatePresence } from "framer-motion";
import {
  Archive,
  Trash2,
  FolderInput,
  Clock,
  MoreHorizontal,
  Reply,
  ReplyAll,
  Forward,
  Send,
  Paperclip,
  ChevronDown,
  Mail,
  FileText,
  Image,
} from "lucide-react";
import { format } from "date-fns";
import { useAppStore } from "@/lib/store";

export default function ThreadView() {
  const { threads, activeThreadId, mailboxes, setComposeOpen } = useAppStore();

  const thread = threads.find((t) => t.id === activeThreadId);
  const mailbox = thread
    ? mailboxes.find((m) => m.id === thread.mailboxId)
    : null;

  if (!thread) {
    return (
      <div className="flex-1 flex items-center justify-center relative">
        <div className="glow-blue -top-20 -right-20" />
        <div className="glow-violet bottom-10 left-10" />
        <div className="text-center">
          <div className="w-20 h-20 rounded-2xl glass-subtle flex items-center justify-center mx-auto mb-5">
            <Mail size={36} className="text-muted/40" />
          </div>
          <p className="text-muted text-lg font-medium">Select a conversation</p>
          <p className="brand-gradient-text text-sm mt-2 font-medium">
            Less Busy. More Business.
          </p>
        </div>
      </div>
    );
  }

  const lastMsg = thread.messages[thread.messages.length - 1];

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Thread Header */}
      <div className="px-6 py-4 border-b border-border/30">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">{thread.subject}</h2>
            <div className="flex items-center gap-2 mt-1">
              {thread.labels.map((label) => (
                <span
                  key={label}
                  className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] text-muted border border-white/[0.06]"
                >
                  {label}
                </span>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass">
              <Archive size={16} />
            </button>
            <button className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass">
              <Trash2 size={16} />
            </button>
            <button className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass">
              <FolderInput size={16} />
            </button>
            <button className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass">
              <Clock size={16} />
            </button>
            <button className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass">
              <MoreHorizontal size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        <AnimatePresence>
          {thread.messages.map((msg, idx) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.08, duration: 0.25 }}
              className="mb-6"
            >
              <div className="glass-subtle glass-edge rounded-2xl p-5">
                {/* Message Header */}
                <div className="flex items-start gap-3 mb-4">
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold text-white shrink-0"
                    style={{
                      background: mailbox?.color || "#2563EB",
                    }}
                  >
                    {msg.from.name[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white">
                        {msg.from.name}
                      </span>
                      <span className="text-xs text-muted">
                        &lt;{msg.from.email}&gt;
                      </span>
                    </div>
                    <div className="text-xs text-muted mt-0.5">
                      to{" "}
                      {msg.to.map((t) => t.name).join(", ")}
                      {msg.cc && msg.cc.length > 0 && (
                        <> cc {msg.cc.map((c) => c.name).join(", ")}</>
                      )}
                    </div>
                  </div>
                  <span className="text-xs text-muted shrink-0">
                    {format(new Date(msg.receivedAt), "MMM d, h:mm a")}
                  </span>
                </div>

                {/* Message Body */}
                <div
                  className="text-sm text-white/80 leading-relaxed prose prose-invert prose-sm max-w-none"
                  dangerouslySetInnerHTML={{ __html: msg.body }}
                />

                {/* Attachments */}
                {msg.hasAttachments && msg.attachments && (
                  <div className="mt-4 pt-3 border-t border-border/30">
                    <div className="flex items-center gap-2 flex-wrap">
                      {msg.attachments.map((att, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-2 px-3 py-2 rounded-xl glass-subtle text-xs cursor-pointer hover:bg-white/[0.06] transition-glass"
                        >
                          {att.type === "pdf" ? (
                            <FileText size={14} className="text-red-400" />
                          ) : att.type.startsWith("image") ? (
                            <Image size={14} className="text-blue-400" />
                          ) : (
                            <Paperclip size={14} className="text-muted" />
                          )}
                          <span className="text-white">{att.name}</span>
                          <span className="text-muted">{att.size}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Reply Area */}
      <div className="px-6 py-4 border-t border-border/30">
        <div className="glass-subtle glass-edge rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-muted hover:text-white hover:bg-white/[0.06] transition-glass">
              <Reply size={13} /> Reply
            </button>
            <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-muted hover:text-white hover:bg-white/[0.06] transition-glass">
              <ReplyAll size={13} /> Reply All
            </button>
            <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-muted hover:text-white hover:bg-white/[0.06] transition-glass">
              <Forward size={13} /> Forward
            </button>
          </div>
          <textarea
            placeholder="Reply to this thread..."
            className="w-full bg-transparent text-sm text-white placeholder-muted/50 resize-none outline-none min-h-[60px]"
            rows={3}
          />
          <div className="flex items-center justify-between mt-2">
            <div className="flex items-center gap-1">
              <button className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass">
                <Paperclip size={14} />
              </button>
            </div>
            <button className="flex items-center gap-2 px-4 py-2 brand-gradient rounded-xl text-white text-sm font-semibold shadow-lg shadow-blue-500/20">
              <Send size={14} />
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
