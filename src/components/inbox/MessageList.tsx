"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { formatDistanceToNow } from "date-fns";
import {
  Paperclip,
  Star,
  CheckSquare,
  Square,
  Trash2,
  Archive,
  Mail,
  MailOpen,
  ChevronDown,
  Inbox,
  Search,
  Filter,
  RefreshCw,
  PenLine,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import type { Thread, Mailbox } from "@/lib/types";

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const labelColorMap: Record<string, string> = {
  Important: "bg-red-500/20 text-red-300 border-red-500/30",
  Sales: "bg-blue-500/20 text-blue-300 border-blue-500/30",
  Support: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  Bug: "bg-red-600/20 text-red-400 border-red-600/30",
  Internal: "bg-violet-500/20 text-violet-300 border-violet-500/30",
  Finance: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  Partnerships: "bg-indigo-500/20 text-indigo-300 border-indigo-500/30",
  Urgent: "bg-rose-500/20 text-rose-300 border-rose-500/30",
};

function filterThreads(
  threads: Thread[],
  activeNav: string,
  activeMailboxId: string | null,
  mailboxEmails: string[]
): Thread[] {
  let filtered = threads;

  if (activeMailboxId) {
    filtered = filtered.filter((t) => t.mailboxId === activeMailboxId);
  }

  switch (activeNav) {
    case "starred":
      filtered = filtered.filter((t) => t.isStarred);
      break;
    case "sent":
      filtered = filtered.filter((t) =>
        t.messages.some((m) => mailboxEmails.includes(m.from.email))
      );
      break;
    case "drafts":
      filtered = filtered.filter((t) => t.isDraft);
      break;
    case "snoozed":
      filtered = [];
      break;
    case "spam":
      filtered = filtered.filter((t) => t.folder === "Spam");
      break;
    case "trash":
      filtered = filtered.filter((t) => t.folder === "Trash");
      break;
    case "archive":
      filtered = filtered.filter((t) => t.labels.includes("Archive"));
      break;
    case "inbox":
    default:
      break;
  }

  // Sort by most recent
  return filtered.sort(
    (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
  );
}

/* ------------------------------------------------------------------ */
/*  MessageRow                                                         */
/* ------------------------------------------------------------------ */

interface MessageRowProps {
  thread: Thread;
  isActive: boolean;
  isSelected: boolean;
  selectionMode: boolean;
  mailboxColor: string;
  onSelect: (id: string) => void;
  onToggleStar: (id: string) => void;
  onClick: (id: string) => void;
}

function MessageRow({
  thread,
  isActive,
  isSelected,
  selectionMode,
  mailboxColor,
  onSelect,
  onToggleStar,
  onClick,
}: MessageRowProps) {
  const lastMessage = thread.messages[thread.messages.length - 1];
  const senderName = thread.participants[0]?.name ?? "Unknown";
  const initial = senderName.charAt(0).toUpperCase();
  const timeAgo = formatDistanceToNow(new Date(thread.lastMessageAt), { addSuffix: false });

  // Shorten time display
  const shortTime = timeAgo
    .replace("about ", "")
    .replace("less than a minute", "<1m")
    .replace(" minutes", "m")
    .replace(" minute", "m")
    .replace(" hours", "h")
    .replace(" hour", "h")
    .replace(" days", "d")
    .replace(" day", "d")
    .replace(" months", "mo")
    .replace(" month", "mo");

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8, scale: 0.98 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className={`
        group relative px-4 py-3.5 cursor-pointer transition-glass rounded-xl mx-2 mb-0.5
        ${isActive ? "glass border border-white/10 shadow-lg shadow-blue-500/5" : "glass-hover border border-transparent"}
      `}
      onClick={() => onClick(thread.id)}
    >
      <div className="flex items-start gap-3">
        {/* Checkbox / Unread dot */}
        <div className="flex items-center pt-0.5 flex-shrink-0">
          {selectionMode ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onSelect(thread.id);
              }}
              className="text-muted hover:text-text transition-colors"
            >
              {isSelected ? (
                <CheckSquare size={16} className="text-blue-400" />
              ) : (
                <Square size={16} />
              )}
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              {!thread.isRead && (
                <div className="unread-dot animate-pulse-dot" />
              )}
              {thread.isRead && <div className="w-2" />}
            </div>
          )}
        </div>

        {/* Avatar */}
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-semibold text-white/90 shadow-md"
          style={{ backgroundColor: mailboxColor + "33", borderColor: mailboxColor, borderWidth: 1.5, color: mailboxColor }}
        >
          {initial}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-0.5">
            <span
              className={`text-sm truncate ${
                thread.isRead ? "text-muted" : "text-text font-semibold"
              }`}
            >
              {senderName}
            </span>
            <span className="text-[11px] text-muted flex-shrink-0">{shortTime}</span>
          </div>

          <p
            className={`text-[13px] truncate leading-snug ${
              thread.isRead ? "text-muted/80" : "text-text/90"
            }`}
          >
            {thread.subject}
          </p>

          <div className="flex items-center gap-2 mt-1">
            <p className="text-xs text-muted/60 truncate flex-1">{lastMessage?.snippet}</p>
          </div>

          {/* Bottom row: labels, attachment, star */}
          <div className="flex items-center gap-1.5 mt-1.5">
            {thread.labels.map((label) => (
              <span
                key={label}
                className={`text-[10px] px-1.5 py-0.5 rounded-full border ${
                  labelColorMap[label] ?? "bg-white/5 text-muted border-white/10"
                }`}
              >
                {label}
              </span>
            ))}

            {lastMessage?.hasAttachments && (
              <Paperclip size={11} className="text-muted/50 flex-shrink-0" />
            )}

            <span className="flex-1" />

            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleStar(thread.id);
              }}
              className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5"
            >
              <Star
                size={14}
                className={
                  thread.isStarred
                    ? "fill-amber-400 text-amber-400"
                    : "text-muted/50 hover:text-amber-400"
                }
              />
            </button>
            {thread.isStarred && (
              <Star
                size={14}
                className="fill-amber-400 text-amber-400 group-hover:opacity-0 absolute right-4 bottom-3.5 transition-opacity"
                style={{ pointerEvents: "none" }}
              />
            )}
          </div>
        </div>
      </div>

      {/* Active thread accent line */}
      {isActive && (
        <div className="absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full brand-gradient" />
      )}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/*  MessageList (main export)                                          */
/* ------------------------------------------------------------------ */

const listVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.03,
    },
  },
};

export default function MessageList() {
  const {
    threads,
    mailboxes,
    activeNav,
    activeMailboxId,
    activeThreadId,
    setActiveThread,
    toggleStar,
    setComposeOpen,
    setComposeDraft,
    markMessage,
    moveMessage,
    deleteMessage,
    refreshMessages,
  } = useAppStore();

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread" | "starred" | "attachments">("all");
  const [refreshing, setRefreshing] = useState(false);

  const mailboxEmails = useMemo(
    () => mailboxes.map((m) => m.email),
    [mailboxes]
  );

  const filteredThreads = useMemo(() => {
    let result = filterThreads(threads, activeNav, activeMailboxId, mailboxEmails);
    switch (filter) {
      case "unread":
        result = result.filter((t) => !t.isRead);
        break;
      case "starred":
        result = result.filter((t) => t.isStarred);
        break;
      case "attachments":
        result = result.filter((t) => t.messages.some((m) => m.hasAttachments));
        break;
    }
    return result;
  }, [threads, activeNav, activeMailboxId, filter, mailboxEmails]);

  const selectionMode = selectedIds.size > 0;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    if (selectedIds.size === filteredThreads.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredThreads.map((t) => t.id)));
    }
  };

  const clearSelection = () => setSelectedIds(new Set());

  const handleBulkMarkRead = async () => {
    const ids = Array.from(selectedIds);
    for (const threadId of ids) {
      const thread = threads.find((t) => t.id === threadId);
      if (thread) {
        for (const msg of thread.messages) {
          await markMessage(msg.id, true);
        }
      }
    }
    clearSelection();
  };

  const handleBulkArchive = async () => {
    const ids = Array.from(selectedIds);
    for (const threadId of ids) {
      const thread = threads.find((t) => t.id === threadId);
      if (thread) {
        for (const msg of thread.messages) {
          await moveMessage(msg.id, "Archive");
        }
      }
    }
    clearSelection();
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    for (const threadId of ids) {
      const thread = threads.find((t) => t.id === threadId);
      if (thread) {
        for (const msg of thread.messages) {
          await deleteMessage(msg.id);
        }
      }
    }
    clearSelection();
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshMessages();
    setRefreshing(false);
  };

  // Clicking a draft reopens it in the compose modal for editing instead of
  // showing it in the read-only thread view.
  const handleThreadClick = (threadId: string) => {
    const thread = threads.find((t) => t.id === threadId);
    if (thread?.isDraft) {
      const msg = thread.messages[0];
      setComposeDraft({
        draftId: msg.id,
        mailboxId: msg.mailboxId,
        to: msg.to.map((t) => t.email).join(", "),
        cc: msg.cc?.map((c) => c.email).join(", "),
        subject: msg.subject === "(No subject)" ? "" : msg.subject,
        body: msg.body,
      });
      setComposeOpen(true);
      return;
    }
    setActiveThread(threadId);
  };

  const mailboxColorFor = (mailboxId: string) =>
    mailboxes.find((m) => m.id === mailboxId)?.color ?? "#2563EB";

  const headerTitle = activeMailboxId
    ? mailboxes.find((m) => m.id === activeMailboxId)?.displayName ?? "Inbox"
    : activeNav === "starred"
    ? "Starred"
    : activeNav === "snoozed"
    ? "Snoozed"
    : activeNav === "sent"
    ? "Sent"
    : activeNav === "drafts"
    ? "Drafts"
    : activeNav === "spam"
    ? "Spam"
    : activeNav === "trash"
    ? "Trash"
    : activeNav === "archive"
    ? "Archive"
    : "All Inboxes";

  return (
    <div className="flex flex-col flex-1 min-h-0 min-w-[380px] max-w-[440px] h-full glass-subtle rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <div>
          <h2 className="text-lg font-semibold text-text">{headerTitle}</h2>
          <p className="text-xs text-muted mt-0.5">
            {filteredThreads.length} conversation{filteredThreads.length !== 1 ? "s" : ""}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Refresh */}
          <button
            onClick={handleRefresh}
            className="p-2 rounded-lg text-muted hover:text-text hover:bg-white/5 transition-colors"
            title="Refresh"
          >
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
          </button>

          {/* Filter dropdown */}
          <div className="relative">
            <button
              onClick={() => setFilterMenuOpen(!filterMenuOpen)}
              className="p-2 rounded-lg text-muted hover:text-text hover:bg-white/5 transition-colors"
              title="Filter"
            >
              <Filter size={16} />
            </button>
            <AnimatePresence>
              {filterMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.97 }}
                  transition={{ duration: 0.12 }}
                  className="absolute right-0 top-full mt-1 z-50 glass rounded-xl py-1 min-w-[140px] shadow-xl border border-white/10"
                >
                  {(["all", "unread", "starred", "attachments"] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => {
                        setFilter(f);
                        setFilterMenuOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 text-sm transition-colors ${
                        filter === f ? "text-blue-400 bg-blue-500/10" : "text-muted hover:text-text hover:bg-white/5"
                      }`}
                    >
                      {f.charAt(0).toUpperCase() + f.slice(1)}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Compose */}
          <button
            onClick={() => setComposeOpen(true)}
            className="p-2 rounded-lg text-muted hover:text-text hover:bg-white/5 transition-colors"
            title="Compose"
          >
            <PenLine size={16} />
          </button>
        </div>
      </div>

      {/* Bulk actions bar (visible when items selected) */}
      <AnimatePresence>
        {selectionMode && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="overflow-hidden"
          >
            <div className="flex items-center gap-1 px-4 py-2 border-b border-white/5">
              <button
                onClick={selectAll}
                className="text-xs text-blue-400 hover:text-blue-300 mr-2"
              >
                {selectedIds.size === filteredThreads.length ? "Deselect all" : "Select all"}
              </button>
              <span className="text-xs text-muted">
                {selectedIds.size} selected
              </span>
              <span className="flex-1" />
              <button onClick={handleBulkMarkRead} className="p-1.5 rounded-md text-muted hover:text-text hover:bg-white/5 transition-colors" title="Mark read">
                <MailOpen size={14} />
              </button>
              <button onClick={handleBulkArchive} className="p-1.5 rounded-md text-muted hover:text-text hover:bg-white/5 transition-colors" title="Archive">
                <Archive size={14} />
              </button>
              <button onClick={handleBulkDelete} className="p-1.5 rounded-md text-muted hover:text-red-400 hover:bg-red-500/10 transition-colors" title="Delete">
                <Trash2 size={14} />
              </button>
              <button
                onClick={clearSelection}
                className="ml-1 text-xs text-muted hover:text-text"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Thread list */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden py-2">
        {filteredThreads.length === 0 ? (
          /* Empty state */
          <div className="flex flex-col items-center justify-center h-full text-center px-8 py-16">
            <div className="w-16 h-16 rounded-2xl glass flex items-center justify-center mb-4">
              <Inbox size={28} className="text-muted/50" />
            </div>
            <p className="text-muted text-sm font-medium">No messages</p>
            <p className="text-muted/50 text-xs mt-1">
              {filter !== "all"
                ? "Try adjusting your filter"
                : "This folder is empty"}
            </p>
          </div>
        ) : (
          <motion.div
            variants={listVariants}
            initial="hidden"
            animate="visible"
          >
            <AnimatePresence mode="popLayout">
              {filteredThreads.map((thread) => (
                <MessageRow
                  key={thread.id}
                  thread={thread}
                  isActive={thread.id === activeThreadId}
                  isSelected={selectedIds.has(thread.id)}
                  selectionMode={selectionMode}
                  mailboxColor={mailboxColorFor(thread.mailboxId)}
                  onSelect={toggleSelect}
                  onToggleStar={toggleStar}
                  onClick={handleThreadClick}
                />
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    </div>
  );
}
