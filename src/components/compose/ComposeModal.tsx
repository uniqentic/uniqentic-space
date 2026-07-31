"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Paperclip,
  Send,
  ChevronDown,
  Save,
} from "lucide-react";
import { useAppStore } from "@/lib/store";

export default function ComposeModal() {
  const { composeOpen, composeDraft, setComposeOpen, setComposeDraft, mailboxes, sendEmail, saveDraft } = useAppStore();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [bcc, setBcc] = useState("");
  const [showCc, setShowCc] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [attachments, setAttachments] = useState<File[]>([]);
  const [draftId, setDraftId] = useState<string | undefined>(undefined);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Update `from` when mailboxes load (after initial mount)
  useEffect(() => {
    if (!from && mailboxes.length > 0) {
      setFrom(mailboxes[0].id);
    }
  }, [mailboxes, from]);

  // Reset form when the modal transitions from closed to open — use
  // composeDraft for pre-fill if available. This must NOT depend on
  // `mailboxes`: re-running on every mailboxes update (e.g. after
  // createMailbox/deleteMailbox elsewhere in the app) would wipe out
  // whatever the user had already typed or attached while composing.
  useEffect(() => {
    if (composeOpen) {
      setFrom(composeDraft?.mailboxId || mailboxes[0]?.id || "");
      setTo(composeDraft?.to ?? "");
      setCc(composeDraft?.cc ?? "");
      setBcc("");
      setShowCc(composeDraft?.cc ? true : false);
      setSubject(composeDraft?.subject ?? "");
      setBody(composeDraft?.body ?? "");
      setSending(false);
      setSavingDraft(false);
      setError("");
      setSuccess("");
      setAttachments([]);
      setDraftId(composeDraft?.draftId);
      // Clear draft after it has been consumed
      setComposeDraft(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [composeOpen]);

  const hasContent = to.trim() || cc.trim() || bcc.trim() || subject.trim() || body.trim() || attachments.length > 0;

  const handleClose = () => {
    if (hasContent) {
      const confirmed = window.confirm("You have unsaved content. Are you sure you want to discard this message?");
      if (!confirmed) return;
    }
    setComposeOpen(false);
  };

  const handleBackdropClick = () => {
    if (hasContent) {
      const confirmed = window.confirm("You have unsaved content. Are you sure you want to discard this message?");
      if (!confirmed) return;
    }
    setComposeOpen(false);
  };

  const handleSend = async () => {
    if (!from) {
      setError("Please select a sender address.");
      return;
    }
    if (!to.trim()) {
      setError("Please enter at least one recipient.");
      return;
    }
    if (!subject.trim()) {
      setError("Please enter a subject.");
      return;
    }

    setSending(true);
    setError("");
    setSuccess("");

    try {
      const toArr = to.split(",").map((s) => s.trim()).filter(Boolean);
      const ccArr = cc ? cc.split(",").map((s) => s.trim()).filter(Boolean) : undefined;
      const bccArr = bcc ? bcc.split(",").map((s) => s.trim()).filter(Boolean) : undefined;

      // Convert File objects to base64 attachment payloads
      const attachmentPayloads = attachments.length > 0
        ? await Promise.all(
            attachments.map(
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
        mailboxId: from,
        to: toArr,
        cc: ccArr,
        bcc: bccArr,
        subject,
        body,
        draftId,
        attachments: attachmentPayloads,
      });

      setSuccess("Message sent successfully.");

      // Close modal shortly after success so user sees the feedback
      setTimeout(() => {
        setComposeOpen(false);
      }, 800);
    } catch (err: any) {
      setError(err.message || "Failed to send email. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!from) {
      setError("Please select a sender address.");
      return;
    }

    setSavingDraft(true);
    setError("");
    setSuccess("");

    try {
      const toArr = to.split(",").map((s) => s.trim()).filter(Boolean);
      const ccArr = cc ? cc.split(",").map((s) => s.trim()).filter(Boolean) : undefined;
      const bccArr = bcc ? bcc.split(",").map((s) => s.trim()).filter(Boolean) : undefined;

      const attachmentPayloads = attachments.length > 0
        ? await Promise.all(
            attachments.map(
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

      const savedId = await saveDraft({
        draftId,
        mailboxId: from,
        to: toArr,
        cc: ccArr,
        bcc: bccArr,
        subject,
        body,
        attachments: attachmentPayloads,
      });

      if (savedId) {
        setDraftId(savedId);
        setSuccess("Draft saved.");
        setTimeout(() => setComposeOpen(false), 800);
      } else {
        setError("Failed to save draft. Please try again.");
      }
    } finally {
      setSavingDraft(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    // eslint-disable-next-line no-console
    console.log("[compose] file input change fired, files:", files?.length ?? 0, files ? Array.from(files).map((f) => f.name) : []);
    if (files && files.length > 0) {
      setAttachments((prev) => [...prev, ...Array.from(files)]);
      setSuccess(`Attached: ${Array.from(files).map((f) => f.name).join(", ")}`);
      setTimeout(() => setSuccess((s) => (s.startsWith("Attached:") ? "" : s)), 3000);
    } else {
      console.warn("[compose] file input change fired but files list is empty");
    }
    // Reset the input so the same file can be re-selected
    e.target.value = "";
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <AnimatePresence>
      {composeOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
          onClick={handleBackdropClick}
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
                <button
                  onClick={handleClose}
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
                  placeholder="Recipients (comma-separated)"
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

              {/* Attachments list */}
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {attachments.map((file, i) => (
                    <span
                      key={`${file.name}-${i}`}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.06] text-xs text-white/80"
                    >
                      <Paperclip size={10} />
                      {file.name}
                      <button
                        onClick={() => removeAttachment(i)}
                        className="ml-1 text-muted hover:text-red-400 transition-colors"
                      >
                        <X size={10} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Error */}
            {error && (
              <div className="px-5 pb-2">
                <p className="text-xs text-red-400">{error}</p>
              </div>
            )}

            {/* Success */}
            {success && (
              <div className="px-5 pb-2">
                <p className="text-xs text-emerald-400">{success}</p>
              </div>
            )}

            {/* Footer */}
            <div className="flex items-center justify-between px-5 py-3 border-t border-border/30">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass"
                  title="Attach files"
                >
                  <Paperclip size={16} />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={handleSaveDraft}
                  disabled={sending || savingDraft || !from || !hasContent}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-muted hover:text-white hover:bg-white/[0.06] disabled:opacity-50 transition-glass"
                >
                  <Save size={14} />
                  {savingDraft ? "Saving…" : "Save Draft"}
                </button>
                <button
                  onClick={handleSend}
                  disabled={sending || !to.trim() || !subject.trim() || !from}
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
