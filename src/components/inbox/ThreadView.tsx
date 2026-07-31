"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import DOMPurify from "dompurify";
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
  Star,
  Eye,
  EyeOff,
  Tag,
} from "lucide-react";
import { format } from "date-fns";
import { useAppStore } from "@/lib/store";

const AVAILABLE_LABELS = [
  "Important",
  "Sales",
  "Support",
  "Bug",
  "Internal",
  "Finance",
  "Partnerships",
  "Urgent",
];

export default function ThreadView() {
  const {
    threads,
    activeThreadId,
    mailboxes,
    setComposeOpen,
    setComposeDraft,
    sendEmail,
    loadFullMessage,
    moveMessage,
    markMessage,
    toggleStar,
    updateLabels,
  } = useAppStore();

  const [replyText, setReplyText] = useState("");
  const [replyMode, setReplyMode] = useState<"reply" | "replyAll" | "forward">("reply");
  const [replyFrom, setReplyFrom] = useState<string>("");
  const [replyAttachments, setReplyAttachments] = useState<File[]>([]);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [labelPickerOpen, setLabelPickerOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const replyFileInputRef = useRef<HTMLInputElement>(null);

  const thread = threads.find((t) => t.id === activeThreadId);
  const mailbox = thread
    ? mailboxes.find((m) => m.id === thread.mailboxId)
    : null;

  // Default "From" to the thread's mailbox
  useEffect(() => {
    if (thread) {
      setReplyFrom(thread.mailboxId);
    }
  }, [thread?.mailboxId]);

  // Load full message bodies when a thread is selected
  useEffect(() => {
    if (!thread) return;
    for (const msg of thread.messages) {
      // If body is just the snippet (not yet loaded), fetch the full body
      if (!msg.body || msg.body === msg.snippet || msg.body.length < msg.snippet.length + 10) {
        loadFullMessage(msg.id);
      }
    }
  }, [activeThreadId, thread?.id]);

  // Mark unread messages as read when their thread is opened
  useEffect(() => {
    if (!thread) return;
    for (const msg of thread.messages) {
      if (!msg.isRead) {
        markMessage(msg.id, true);
      }
    }
  }, [activeThreadId, thread?.id]);

  const showToast = useCallback((message: string, type: "success" | "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const handleReplyMode = useCallback((mode: "reply" | "replyAll" | "forward") => {
    if (mode === "forward" && thread) {
      // Open compose modal pre-filled with forwarded message
      const lastMsg = thread.messages[thread.messages.length - 1];
      const fwdHeader = `\n\n---------- Forwarded message ----------\nFrom: ${lastMsg.from.name} <${lastMsg.from.email}>\nDate: ${new Date(lastMsg.receivedAt).toLocaleString()}\nSubject: ${lastMsg.subject}\n`;
      // Strip HTML tags for the forwarded body (compose modal uses plain text)
      const plainBody = lastMsg.body
        ? lastMsg.body.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '')
        : lastMsg.snippet;
      setComposeDraft({
        subject: `Fwd: ${lastMsg.subject}`,
        body: fwdHeader + plainBody,
      });
      setComposeOpen(true);
      return;
    }
    setReplyMode(mode);
    setTimeout(() => textareaRef.current?.focus(), 0);
  }, [thread, setComposeDraft, setComposeOpen]);

  const handleSend = useCallback(async () => {
    if (!thread || !replyText.trim()) return;

    const lastMsg = thread.messages[thread.messages.length - 1];
    setSending(true);

    try {
      const fromMailbox = mailboxes.find((m) => m.id === (replyFrom || thread.mailboxId));
      const toEmails = replyMode === "replyAll"
        ? lastMsg.to.map((t) => t.email).filter((e) => e !== fromMailbox?.email)
        : [lastMsg.from.email];
      const ccEmails = replyMode === "replyAll" && lastMsg.cc
        ? lastMsg.cc.map((c) => c.email).filter((e) => e !== fromMailbox?.email)
        : undefined;

      // Convert File objects to base64 attachment payloads
      const attachmentPayloads = replyAttachments.length > 0
        ? await Promise.all(
            replyAttachments.map(
              (file) =>
                new Promise<{ filename: string; content: string; contentType: string }>(
                  (resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => {
                      const dataUrl = reader.result as string;
                      const base64 = dataUrl.split(",")[1];
                      resolve({
                        filename: file.name,
                        content: base64,
                        contentType: file.type || "application/octet-stream",
                      });
                    };
                    reader.onerror = reject;
                    reader.readAsDataURL(file);
                  },
                ),
            ),
          )
        : undefined;

      await sendEmail({
        mailboxId: replyFrom || thread.mailboxId,
        to: toEmails,
        cc: ccEmails,
        subject: lastMsg.subject.startsWith("Re: ") ? lastMsg.subject : `Re: ${lastMsg.subject}`,
        body: replyText,
        inReplyTo: lastMsg.msgid || undefined,
        threadId: thread.id,
        references: lastMsg.msgid || undefined,
        attachments: attachmentPayloads,
      });

      setReplyText("");
      setReplyAttachments([]);
      showToast("Message sent", "success");
    } catch {
      showToast("Failed to send message", "error");
    } finally {
      setSending(false);
    }
  }, [thread, replyText, replyMode, mailbox, sendEmail, showToast]);

  const handleArchive = useCallback(async () => {
    if (!thread) return;
    try {
      await moveMessage(thread.messages[0].id, "Archive");
      showToast("Thread archived", "success");
    } catch {
      showToast("Failed to archive", "error");
    }
  }, [thread, moveMessage, showToast]);

  const handleTrash = useCallback(async () => {
    if (!thread) return;
    try {
      await moveMessage(thread.messages[0].id, "Trash");
      showToast("Thread moved to trash", "success");
    } catch {
      showToast("Failed to move to trash", "error");
    }
  }, [thread, moveMessage, showToast]);

  const handleToggleRead = useCallback(async () => {
    if (!thread) return;
    try {
      await markMessage(thread.messages[0].id, !thread.isRead);
      showToast(thread.isRead ? "Marked as unread" : "Marked as read", "success");
    } catch {
      showToast("Failed to toggle read status", "error");
    }
  }, [thread, markMessage, showToast]);

  const handleToggleStar = useCallback(() => {
    if (!thread) return;
    toggleStar(thread.id);
  }, [thread, toggleStar]);

  const handleToggleLabel = useCallback((label: string) => {
    if (!thread) return;
    const next = thread.labels.includes(label)
      ? thread.labels.filter((l) => l !== label)
      : [...thread.labels, label];
    updateLabels(thread.id, next);
  }, [thread, updateLabels]);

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
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`absolute top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl text-sm font-medium shadow-lg ${
              toast.type === "success"
                ? "bg-green-500/20 text-green-400 border border-green-500/30"
                : "bg-red-500/20 text-red-400 border border-red-500/30"
            }`}
          >
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Thread Header */}
      <div className="px-6 py-4 border-b border-border/30">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">{thread.subject}</h2>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              {thread.labels.map((label) => (
                <button
                  key={label}
                  onClick={() => handleToggleLabel(label)}
                  className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] text-muted border border-white/[0.06] hover:border-red-500/30 hover:text-red-300 transition-glass"
                  title="Click to remove label"
                >
                  {label} ×
                </button>
              ))}
              <div className="relative">
                <button
                  onClick={() => setLabelPickerOpen((v) => !v)}
                  className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-white/[0.03] text-muted border border-dashed border-white/[0.12] hover:text-white hover:border-white/30 transition-glass"
                >
                  <Tag size={10} /> Label
                </button>
                <AnimatePresence>
                  {labelPickerOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -4, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.97 }}
                      transition={{ duration: 0.12 }}
                      className="absolute left-0 top-full mt-1 z-50 glass rounded-xl py-1.5 min-w-[160px] shadow-xl border border-white/10"
                    >
                      {AVAILABLE_LABELS.map((label) => {
                        const active = thread.labels.includes(label);
                        return (
                          <button
                            key={label}
                            onClick={() => handleToggleLabel(label)}
                            className={`w-full text-left px-3 py-1.5 text-xs transition-colors flex items-center justify-between ${
                              active ? "text-blue-400 bg-blue-500/10" : "text-muted hover:text-text hover:bg-white/5"
                            }`}
                          >
                            {label}
                            {active && <span className="text-blue-400">✓</span>}
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={handleArchive}
              className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass"
              title="Archive"
            >
              <Archive size={16} />
            </button>
            <button
              onClick={handleTrash}
              className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass"
              title="Trash"
            >
              <Trash2 size={16} />
            </button>
            <button
              onClick={handleToggleStar}
              className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass"
              title={thread.isStarred ? "Unstar" : "Star"}
            >
              <Star size={16} className={thread.isStarred ? "fill-yellow-400 text-yellow-400" : ""} />
            </button>
            <button
              onClick={handleToggleRead}
              className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass"
              title={thread.isRead ? "Mark as unread" : "Mark as read"}
            >
              {thread.isRead ? <EyeOff size={16} /> : <Eye size={16} />}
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
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4">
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

                {/* Message Body — sanitized */}
                <div
                  className="text-sm text-white/80 leading-relaxed prose prose-invert prose-sm max-w-none"
                  dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(msg.body) }}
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
            <button
              onClick={() => handleReplyMode("reply")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-glass ${
                replyMode === "reply"
                  ? "text-white bg-white/[0.06]"
                  : "text-muted hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <Reply size={13} /> Reply
            </button>
            <button
              onClick={() => handleReplyMode("replyAll")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-glass ${
                replyMode === "replyAll"
                  ? "text-white bg-white/[0.06]"
                  : "text-muted hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <ReplyAll size={13} /> Reply All
            </button>
            <button
              onClick={() => handleReplyMode("forward")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-glass ${
                replyMode === "forward"
                  ? "text-white bg-white/[0.06]"
                  : "text-muted hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <Forward size={13} /> Forward
            </button>
            {/* From selector */}
            {mailboxes.length > 1 && (
              <div className="flex items-center gap-1.5 ml-auto">
                <span className="text-xs text-muted">From</span>
                <div className="relative">
                  <select
                    value={replyFrom}
                    onChange={(e) => setReplyFrom(e.target.value)}
                    className="bg-transparent text-xs text-white outline-none appearance-none cursor-pointer pr-4"
                  >
                    {mailboxes.map((mb) => (
                      <option key={mb.id} value={mb.id} className="bg-surface text-white">
                        {mb.email}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={10} className="absolute right-0 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                </div>
              </div>
            )}
          </div>
          <textarea
            ref={textareaRef}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder={
              replyMode === "forward"
                ? "Forward this message..."
                : "Reply to this thread..."
            }
            className="w-full bg-transparent text-sm text-white placeholder-muted/50 resize-none outline-none min-h-[60px]"
            rows={3}
          />
          <div className="flex items-center justify-between mt-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => replyFileInputRef.current?.click()}
                className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass"
                title="Attach files"
              >
                <Paperclip size={14} />
              </button>
              <input
                ref={replyFileInputRef}
                type="file"
                multiple
                onChange={(e) => {
                  const files = e.target.files;
                  // eslint-disable-next-line no-console
                  console.log("[reply] file input change fired, files:", files?.length ?? 0, files ? Array.from(files).map((f) => f.name) : []);
                  if (files && files.length > 0) {
                    setReplyAttachments((prev) => [...prev, ...Array.from(files)]);
                    showToast(`Attached: ${Array.from(files).map((f) => f.name).join(", ")}`, "success");
                  } else {
                    console.warn("[reply] file input change fired but files list is empty");
                  }
                  e.target.value = "";
                }}
                className="hidden"
              />
            </div>
            <button
              onClick={handleSend}
              disabled={sending || !replyText.trim()}
              className="flex items-center gap-2 px-4 py-2 brand-gradient rounded-xl text-white text-sm font-semibold shadow-lg shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send size={14} />
              {sending ? "Sending..." : "Send"}
            </button>
          </div>
          {/* Reply attachments list */}
          {replyAttachments.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {replyAttachments.map((file, i) => (
                <span
                  key={`${file.name}-${i}`}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.06] text-xs text-white/80"
                >
                  <Paperclip size={10} />
                  {file.name}
                  <button
                    onClick={() => setReplyAttachments((prev) => prev.filter((_, j) => j !== i))}
                    className="ml-1 text-muted hover:text-red-400 transition-colors"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
