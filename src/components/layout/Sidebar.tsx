"use client";

import { motion } from "framer-motion";
import {
  Inbox,
  Star,
  Clock,
  Send,
  FileText,
  Calendar,
  AlertTriangle,
  Trash2,
  Archive,
  Plus,
  Mail,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { NavItem } from "@/lib/types";

const navItems: { id: NavItem; label: string; icon: React.ReactNode }[] = [
  { id: "inbox", label: "Inbox", icon: <Inbox size={18} /> },
  { id: "starred", label: "Starred", icon: <Star size={18} /> },
  { id: "snoozed", label: "Snoozed", icon: <Clock size={18} /> },
  { id: "sent", label: "Sent", icon: <Send size={18} /> },
  { id: "drafts", label: "Drafts", icon: <FileText size={18} /> },
  { id: "scheduled", label: "Scheduled", icon: <Calendar size={18} /> },
  { id: "spam", label: "Spam", icon: <AlertTriangle size={18} /> },
  { id: "trash", label: "Trash", icon: <Trash2 size={18} /> },
  { id: "archive", label: "Archive", icon: <Archive size={18} /> },
];

const defaultLabels = [
  { name: "Important", color: "#EF4444" },
  { name: "Sales", color: "#2563EB" },
  { name: "Support", color: "#F59E0B" },
  { name: "Internal", color: "#8B5CF6" },
  { name: "Finance", color: "#10B981" },
];

export default function Sidebar() {
  const {
    mailboxes,
    activeNav,
    activeMailboxId,
    setActiveNav,
    setActiveMailbox,
    setComposeOpen,
    threads,
    user,
  } = useAppStore();

  const getNavCount = (nav: NavItem) => {
    if (nav === "inbox") return threads.filter((t) => !t.isRead).length;
    if (nav === "starred") return threads.filter((t) => t.isStarred).length;
    return 0;
  };

  const statusColor = (status: string) => {
    switch (status) {
      case "synced":
        return "#10B981";
      case "syncing":
        return "#F59E0B";
      case "needs-reauth":
        return "#F97316";
      case "error":
        return "#EF4444";
      default:
        return "#94A3B8";
    }
  };

  return (
    <aside className="glass-subtle glass-edge w-[260px] h-full flex flex-col shrink-0 overflow-hidden">
      {/* Logo */}
      <div className="px-5 pt-5 pb-4">
        <div className="flex items-center gap-2.5 mb-1">
          <div className="w-8 h-8 rounded-lg brand-gradient flex items-center justify-center">
            <Mail size={16} className="text-white" />
          </div>
          <span className="font-semibold text-base brand-gradient-text">
            Uniqentic Space
          </span>
        </div>
        <p className="text-[11px] text-muted ml-[42px] -mt-0.5">
          Less Busy. More Business.
        </p>
      </div>

      {/* Scrollable area: All Inboxes + Mailbox List + Nav */}
      <nav className="flex-1 min-h-0 overflow-y-auto px-3">

      {/* All Inboxes */}
      <div className="mb-1">
        <button
          onClick={() => {
            setActiveMailbox(null);
            setActiveNav("inbox");
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm transition-glass ${
            !activeMailboxId && activeNav === "inbox"
              ? "glass-hover text-white"
              : "text-muted hover:text-white hover:bg-white/[0.03]"
          }`}
        >
          <Inbox size={18} />
          <span className="font-medium">All Inboxes</span>
          <span className="ml-auto text-xs text-muted">
            {threads.filter((t) => !t.isRead).length}
          </span>
        </button>
      </div>

      {/* Mailbox List */}
      <div className="mb-3">
        <div className="text-[10px] uppercase tracking-wider text-muted/60 px-3 mb-1.5 font-medium">
          Accounts
        </div>
        {mailboxes.map((mb) => (
          <motion.button
            key={mb.id}
            whileHover={{ x: 2 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setActiveMailbox(mb.id)}
            className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-sm transition-glass mb-0.5 ${
              activeMailboxId === mb.id
                ? "glass-hover text-white"
                : "text-muted hover:text-white hover:bg-white/[0.03]"
            }`}
          >
            <div
              className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-semibold text-white shrink-0"
              style={{ background: mb.color }}
            >
              {mb.displayName[0]}
            </div>
            <span className="truncate font-medium text-[13px]">
              {mb.displayName}
            </span>
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0 ml-auto mr-1"
              style={{ background: statusColor(mb.status) }}
            />
            {mb.unreadCount > 0 && (
              <span className="text-[10px] text-muted">{mb.unreadCount}</span>
            )}
          </motion.button>
        ))}
      </div>

      <div className="h-px bg-border mx-4 mb-2" />

      {/* Primary Nav */}
        <div className="text-[10px] uppercase tracking-wider text-muted/60 px-3 mb-1.5 font-medium">
          Navigation
        </div>
        {navItems.map((item) => {
          const count = getNavCount(item.id);
          const isActive = activeNav === item.id && !activeMailboxId;
          return (
            <motion.button
              key={item.id}
              whileHover={{ x: 2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setActiveNav(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-sm transition-glass mb-0.5 relative ${
                isActive
                  ? "text-white"
                  : "text-muted hover:text-white hover:bg-white/[0.03]"
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="nav-active"
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full brand-gradient"
                  transition={{ duration: 0.2 }}
                />
              )}
              {isActive && (
                <div className="absolute inset-0 glass-hover rounded-xl" />
              )}
              <span className="relative z-10">{item.icon}</span>
              <span className="relative z-10 font-medium text-[13px]">
                {item.label}
              </span>
              {count > 0 && (
                <span className="relative z-10 ml-auto text-[10px] text-muted">
                  {count}
                </span>
              )}
            </motion.button>
          );
        })}

        {/* Labels */}
        <div className="h-px bg-border my-3" />
        <div className="text-[10px] uppercase tracking-wider text-muted/60 px-3 mb-1.5 font-medium">
          Labels
        </div>
        {defaultLabels.map((label) => (
          <div
            key={label.name}
            className="flex items-center gap-2.5 px-3 py-1.5 text-[13px] text-muted hover:text-white transition-glass cursor-pointer rounded-xl hover:bg-white/[0.03]"
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ background: label.color }}
            />
            <span className="font-medium">{label.name}</span>
          </div>
        ))}
      </nav>

      {/* Compose Button */}
      <div className="p-3">
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => setComposeOpen(true)}
          className="w-full brand-gradient rounded-xl py-2.5 flex items-center justify-center gap-2 text-white font-semibold text-sm shadow-lg shadow-blue-500/20"
        >
          <Plus size={18} />
          Compose
        </motion.button>
      </div>

      {/* User info */}
      {user && (
        <div className="px-3 pb-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.02]">
            <div className="w-7 h-7 rounded-full brand-gradient flex items-center justify-center text-white text-[10px] font-semibold shrink-0">
              {user.name[0]}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] text-white font-medium truncate">{user.name}</p>
              <p className="text-[9px] text-muted/50 truncate">{user.orgName}</p>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
