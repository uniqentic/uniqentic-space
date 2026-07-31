"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Settings2,
  Mailbox,
  Upload,
  Filter,
  PenLine,
  Bell,
  Key,
  Server,
  Palette,
  ShieldCheck,
  Users,
  LogOut,
  CheckCircle2,
  Plus,
  Trash2,
  Sun,
  Moon,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import MailboxSettings from "./MailboxSettings";
import BulkImport from "./BulkImport";
import ApiKeySettings from "./ApiKeySettings";
import McpSettings from "./McpSettings";
import TeamSettings from "./TeamSettings";

type SectionId =
  | "general"
  | "mailboxes"
  | "bulk-import"
  | "filters"
  | "signatures"
  | "notifications"
  | "api-keys"
  | "mcp"
  | "team"
  | "appearance"
  | "security";

interface NavEntry {
  id: SectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navItems: NavEntry[] = [
  { id: "general", label: "General", icon: Settings2 },
  { id: "mailboxes", label: "Mailboxes", icon: Mailbox },
  { id: "bulk-import", label: "Bulk Import", icon: Upload },
  { id: "team", label: "Team & Invites", icon: Users },
  { id: "filters", label: "Filters & Rules", icon: Filter },
  { id: "signatures", label: "Signatures", icon: PenLine },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "api-keys", label: "API Keys", icon: Key },
  { id: "mcp", label: "MCP", icon: Server },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "security", label: "Security", icon: ShieldCheck },
];

/* ------------------------------------------------------------------ */
/*  General Settings                                                   */
/* ------------------------------------------------------------------ */
function GeneralSettings() {
  const user = useAppStore((s) => s.user);

  const [orgName, setOrgName] = useState(user?.orgName ?? "");
  const [userName, setUserName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (user) {
      setOrgName(user.orgName ?? "");
      setUserName(user.name ?? "");
      setEmail(user.email ?? "");
    }
  }, [user]);

  const handleSave = () => {
    // Local-only save for now
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="max-w-xl">
      <h3 className="text-base font-semibold text-white mb-1">Organization &amp; Profile</h3>
      <p className="text-xs text-muted mb-6">
        Manage your organization details and personal information.
      </p>

      <div className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-muted mb-1.5">Organization Name</label>
          <input
            type="text"
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            className="w-full rounded-lg border border-border bg-white/[0.03] px-3 py-2 text-sm text-white placeholder-muted/50 focus:border-blue-500/50 focus:outline-none transition-glass"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-muted mb-1.5">Your Name</label>
          <input
            type="text"
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            className="w-full rounded-lg border border-border bg-white/[0.03] px-3 py-2 text-sm text-white placeholder-muted/50 focus:border-blue-500/50 focus:outline-none transition-glass"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-muted mb-1.5">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-border bg-white/[0.03] px-3 py-2 text-sm text-white placeholder-muted/50 focus:border-blue-500/50 focus:outline-none transition-glass"
          />
        </div>
      </div>

      <div className="mt-6 flex items-center gap-3">
        <button
          onClick={handleSave}
          className="px-4 py-2 rounded-lg bg-blue-500/15 text-blue-400 text-sm font-medium hover:bg-blue-500/25 transition-glass"
        >
          Save Changes
        </button>
        {saved && (
          <span className="flex items-center gap-1 text-xs text-emerald-400">
            <CheckCircle2 size={12} /> Saved
          </span>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Filters & Rules Settings                                           */
/* ------------------------------------------------------------------ */
interface Rule {
  id: string;
  from: string;
  subjectContains: string;
  moveTo: string;
}

function FiltersRulesSettings() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [newRule, setNewRule] = useState<Omit<Rule, "id">>({
    from: "",
    subjectContains: "",
    moveTo: "Archive",
  });

  const handleCreateRule = () => {
    if (!newRule.from && !newRule.subjectContains) return;
    const rule: Rule = {
      id: crypto.randomUUID(),
      ...newRule,
    };
    setRules((prev) => [...prev, rule]);
    setNewRule({ from: "", subjectContains: "", moveTo: "Archive" });
    setShowForm(false);
  };

  const handleDeleteRule = (id: string) => {
    setRules((prev) => prev.filter((r) => r.id !== id));
  };

  return (
    <div className="max-w-xl">
      <h3 className="text-base font-semibold text-white mb-1">Filters &amp; Rules</h3>
      <p className="text-xs text-muted mb-6">
        Create rules to automatically organize your incoming emails.
      </p>

      {rules.length === 0 && !showForm && (
        <div className="glass-subtle rounded-2xl p-8 text-center">
          <Filter size={32} className="mx-auto text-muted/40 mb-3" />
          <p className="text-sm text-muted">No rules configured yet.</p>
          <p className="text-xs text-muted/60 mt-1">
            Rules let you automatically sort incoming mail based on sender or subject.
          </p>
        </div>
      )}

      {rules.length > 0 && (
        <div className="space-y-2 mb-4">
          {rules.map((rule) => (
            <div
              key={rule.id}
              className="glass-subtle rounded-xl p-3 flex items-center justify-between"
            >
              <div className="text-xs text-white">
                {rule.from && (
                  <span>
                    From <code className="text-blue-400">{rule.from}</code>
                  </span>
                )}
                {rule.from && rule.subjectContains && <span className="text-muted"> &amp; </span>}
                {rule.subjectContains && (
                  <span>
                    Subject contains <code className="text-blue-400">{rule.subjectContains}</code>
                  </span>
                )}
                <span className="text-muted"> → Move to </span>
                <span className="text-emerald-400">{rule.moveTo}</span>
              </div>
              <button
                onClick={() => handleDeleteRule(rule.id)}
                className="p-1 text-muted hover:text-red-400 transition-glass"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      {showForm ? (
        <div className="glass-subtle glass-edge rounded-2xl p-4 space-y-3">
          <div>
            <label className="block text-xs font-medium text-muted mb-1.5">From</label>
            <input
              type="text"
              placeholder="sender@example.com"
              value={newRule.from}
              onChange={(e) => setNewRule((r) => ({ ...r, from: e.target.value }))}
              className="w-full rounded-lg border border-border bg-white/[0.03] px-3 py-2 text-sm text-white placeholder-muted/50 focus:border-blue-500/50 focus:outline-none transition-glass"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1.5">Subject contains</label>
            <input
              type="text"
              placeholder="keyword or phrase"
              value={newRule.subjectContains}
              onChange={(e) => setNewRule((r) => ({ ...r, subjectContains: e.target.value }))}
              className="w-full rounded-lg border border-border bg-white/[0.03] px-3 py-2 text-sm text-white placeholder-muted/50 focus:border-blue-500/50 focus:outline-none transition-glass"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1.5">Move to folder</label>
            <select
              value={newRule.moveTo}
              onChange={(e) => setNewRule((r) => ({ ...r, moveTo: e.target.value }))}
              className="w-full rounded-lg border border-border bg-white/[0.03] px-3 py-2 text-sm text-white focus:border-blue-500/50 focus:outline-none transition-glass"
            >
              <option value="Archive">Archive</option>
              <option value="Spam">Spam</option>
              <option value="Trash">Trash</option>
              <option value="Important">Important</option>
            </select>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={handleCreateRule}
              className="px-4 py-2 rounded-lg bg-blue-500/15 text-blue-400 text-sm font-medium hover:bg-blue-500/25 transition-glass"
            >
              Create Rule
            </button>
            <button
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg text-sm text-muted hover:text-white hover:bg-white/[0.06] transition-glass"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-500/15 text-blue-400 text-sm font-medium hover:bg-blue-500/25 transition-glass"
        >
          <Plus size={14} /> Create Rule
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Signatures Settings                                                */
/* ------------------------------------------------------------------ */
function SignaturesSettings() {
  const [signature, setSignature] = useState(
    "Best regards,\nYour Name\nUniqentic Space",
  );
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="max-w-xl">
      <h3 className="text-base font-semibold text-white mb-1">Email Signature</h3>
      <p className="text-xs text-muted mb-6">
        Set a default signature that will be appended to your outgoing emails.
      </p>

      <textarea
        value={signature}
        onChange={(e) => setSignature(e.target.value)}
        rows={6}
        className="w-full rounded-lg border border-border bg-white/[0.03] px-3 py-2 text-sm text-white placeholder-muted/50 focus:border-blue-500/50 focus:outline-none transition-glass resize-y"
        placeholder="Write your signature here..."
      />

      <div className="mt-4 flex items-center gap-3">
        <button
          onClick={handleSave}
          className="px-4 py-2 rounded-lg bg-blue-500/15 text-blue-400 text-sm font-medium hover:bg-blue-500/25 transition-glass"
        >
          Save Signature
        </button>
        {saved && (
          <span className="flex items-center gap-1 text-xs text-emerald-400">
            <CheckCircle2 size={12} /> Saved
          </span>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Notifications Settings                                             */
/* ------------------------------------------------------------------ */
function NotificationsSettings() {
  const [emailNotifs, setEmailNotifs] = useState(true);
  const [desktopNotifs, setDesktopNotifs] = useState(false);
  const [soundNotifs, setSoundNotifs] = useState(true);

  const Toggle = ({
    label,
    description,
    value,
    onToggle,
  }: {
    label: string;
    description: string;
    value: boolean;
    onToggle: () => void;
  }) => (
    <div className="flex items-center justify-between py-3">
      <div>
        <p className="text-sm text-white">{label}</p>
        <p className="text-xs text-muted">{description}</p>
      </div>
      <button
        onClick={onToggle}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-glass ${
          value ? "bg-blue-500/40" : "bg-white/10"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full transition-glass ${
            value ? "translate-x-6 bg-blue-400" : "translate-x-1 bg-muted/60"
          }`}
        />
      </button>
    </div>
  );

  return (
    <div className="max-w-xl">
      <h3 className="text-base font-semibold text-white mb-1">Notifications</h3>
      <p className="text-xs text-muted mb-6">
        Configure how you receive notifications about new emails and activity.
      </p>

      <div className="glass-subtle rounded-2xl divide-y divide-border">
        <div className="px-4">
          <Toggle
            label="Email Notifications"
            description="Receive email digests for unread messages"
            value={emailNotifs}
            onToggle={() => setEmailNotifs((v) => !v)}
          />
        </div>
        <div className="px-4">
          <Toggle
            label="Desktop Notifications"
            description="Show browser push notifications for new mail"
            value={desktopNotifs}
            onToggle={() => setDesktopNotifs((v) => !v)}
          />
        </div>
        <div className="px-4">
          <Toggle
            label="Sound"
            description="Play a sound when new mail arrives"
            value={soundNotifs}
            onToggle={() => setSoundNotifs((v) => !v)}
          />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Appearance Settings                                                */
/* ------------------------------------------------------------------ */
function AppearanceSettings() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [fontSize, setFontSize] = useState<"small" | "medium" | "large">("medium");

  const fontSizes = [
    { value: "small" as const, label: "Small", size: "12px" },
    { value: "medium" as const, label: "Medium", size: "14px" },
    { value: "large" as const, label: "Large", size: "16px" },
  ];

  return (
    <div className="max-w-xl">
      <h3 className="text-base font-semibold text-white mb-1">Appearance</h3>
      <p className="text-xs text-muted mb-6">
        Customize how Uniqentic Space looks and feels.
      </p>

      {/* Theme */}
      <div className="mb-6">
        <label className="block text-xs font-medium text-muted mb-3">Theme</label>
        <div className="flex gap-3">
          <button
            onClick={() => setTheme("dark")}
            className={`flex items-center gap-2 px-4 py-3 rounded-xl border transition-glass ${
              theme === "dark"
                ? "border-blue-500/50 bg-blue-500/10 text-white"
                : "border-border bg-white/[0.03] text-muted hover:text-white hover:bg-white/[0.06]"
            }`}
          >
            <Moon size={16} />
            <span className="text-sm">Dark</span>
          </button>
          <button
            onClick={() => setTheme("light")}
            className={`flex items-center gap-2 px-4 py-3 rounded-xl border transition-glass ${
              theme === "light"
                ? "border-blue-500/50 bg-blue-500/10 text-white"
                : "border-border bg-white/[0.03] text-muted hover:text-white hover:bg-white/[0.06]"
            }`}
          >
            <Sun size={16} />
            <span className="text-sm">Light</span>
          </button>
        </div>
      </div>

      {/* Font Size */}
      <div>
        <label className="block text-xs font-medium text-muted mb-3">Font Size</label>
        <div className="flex gap-3">
          {fontSizes.map((fs) => (
            <button
              key={fs.value}
              onClick={() => setFontSize(fs.value)}
              className={`flex-1 px-4 py-3 rounded-xl border transition-glass ${
                fontSize === fs.value
                  ? "border-blue-500/50 bg-blue-500/10 text-white"
                  : "border-border bg-white/[0.03] text-muted hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <span className="text-sm" style={{ fontSize: fs.size }}>
                {fs.label}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Security Settings                                                  */
/* ------------------------------------------------------------------ */
function SecuritySettings() {
  const user = useAppStore((s) => s.user);
  const setTwoFactorEnabled = useAppStore((s) => s.setTwoFactorEnabled);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSaved, setPasswordSaved] = useState(false);

  const [twoFAPromptOpen, setTwoFAPromptOpen] = useState(false);
  const [twoFAPassword, setTwoFAPassword] = useState("");
  const [twoFAError, setTwoFAError] = useState("");
  const [twoFASaving, setTwoFASaving] = useState(false);
  const twoFAEnabled = !!user?.twoFaEnabled;

  const handleToggleTwoFA = () => {
    setTwoFAError("");
    setTwoFAPassword("");
    setTwoFAPromptOpen(true);
  };

  const confirmToggleTwoFA = async () => {
    if (!twoFAPassword) {
      setTwoFAError("Enter your password to confirm.");
      return;
    }
    setTwoFASaving(true);
    setTwoFAError("");
    const success = await setTwoFactorEnabled(twoFAPassword, !twoFAEnabled);
    setTwoFASaving(false);
    if (success) {
      setTwoFAPromptOpen(false);
      setTwoFAPassword("");
    } else {
      setTwoFAError(useAppStore.getState().authError || "Incorrect password");
    }
  };

  const handleChangePassword = () => {
    setPasswordError("");
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("All fields are required.");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }
    // Local-only for now
    setPasswordSaved(true);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setTimeout(() => setPasswordSaved(false), 2000);
  };

  return (
    <div className="max-w-xl">
      <h3 className="text-base font-semibold text-white mb-1">Security</h3>
      <p className="text-xs text-muted mb-6">
        Manage your password and two-factor authentication settings.
      </p>

      {/* Password Change */}
      <div className="glass-subtle glass-edge rounded-2xl p-6 mb-6">
        <h4 className="text-sm font-semibold text-white mb-4">Change Password</h4>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-muted mb-1.5">Current Password</label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => { setCurrentPassword(e.target.value); setPasswordError(""); }}
              className="w-full rounded-lg border border-border bg-white/[0.03] px-3 py-2 text-sm text-white placeholder-muted/50 focus:border-blue-500/50 focus:outline-none transition-glass"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1.5">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => { setNewPassword(e.target.value); setPasswordError(""); }}
              className="w-full rounded-lg border border-border bg-white/[0.03] px-3 py-2 text-sm text-white placeholder-muted/50 focus:border-blue-500/50 focus:outline-none transition-glass"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1.5">Confirm New Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => { setConfirmPassword(e.target.value); setPasswordError(""); }}
              className="w-full rounded-lg border border-border bg-white/[0.03] px-3 py-2 text-sm text-white placeholder-muted/50 focus:border-blue-500/50 focus:outline-none transition-glass"
            />
          </div>
        </div>

        {passwordError && (
          <p className="mt-3 text-xs text-red-400">{passwordError}</p>
        )}

        <div className="mt-4 flex items-center gap-3">
          <button
            onClick={handleChangePassword}
            className="px-4 py-2 rounded-lg bg-blue-500/15 text-blue-400 text-sm font-medium hover:bg-blue-500/25 transition-glass"
          >
            Update Password
          </button>
          {passwordSaved && (
            <span className="flex items-center gap-1 text-xs text-emerald-400">
              <CheckCircle2 size={12} /> Password updated
            </span>
          )}
        </div>
      </div>

      {/* 2FA */}
      <div className="glass-subtle glass-edge rounded-2xl p-6">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-sm font-semibold text-white">Two-Factor Authentication</h4>
            <p className="text-xs text-muted mt-1">
              We&apos;ll email you a 6-digit code on every sign-in.
            </p>
          </div>
          <button
            onClick={handleToggleTwoFA}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-glass ${
              twoFAEnabled ? "bg-blue-500/40" : "bg-white/10"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full transition-glass ${
                twoFAEnabled ? "translate-x-6 bg-blue-400" : "translate-x-1 bg-muted/60"
              }`}
            />
          </button>
        </div>
        {twoFAEnabled && (
          <p className="mt-3 text-xs text-emerald-400">
            Two-factor authentication is enabled. You&apos;ll be asked for an emailed code on sign-in.
          </p>
        )}

        {twoFAPromptOpen && (
          <div className="mt-4 pt-4 border-t border-border/50">
            <label className="block text-xs font-medium text-muted mb-1.5">
              Confirm your password to {twoFAEnabled ? "disable" : "enable"} two-factor authentication
            </label>
            <div className="flex items-center gap-2">
              <input
                type="password"
                value={twoFAPassword}
                onChange={(e) => { setTwoFAPassword(e.target.value); setTwoFAError(""); }}
                onKeyDown={(e) => e.key === "Enter" && confirmToggleTwoFA()}
                className="flex-1 rounded-lg border border-border bg-white/[0.03] px-3 py-2 text-sm text-white placeholder-muted/50 focus:border-blue-500/50 focus:outline-none transition-glass"
                placeholder="Current password"
                autoFocus
              />
              <button
                onClick={confirmToggleTwoFA}
                disabled={twoFASaving}
                className="px-4 py-2 rounded-lg bg-blue-500/15 text-blue-400 text-sm font-medium hover:bg-blue-500/25 transition-glass disabled:opacity-60"
              >
                {twoFASaving ? "Saving…" : "Confirm"}
              </button>
              <button
                onClick={() => { setTwoFAPromptOpen(false); setTwoFAError(""); }}
                className="px-3 py-2 rounded-lg text-sm text-muted hover:text-white hover:bg-white/[0.06] transition-glass"
              >
                Cancel
              </button>
            </div>
            {twoFAError && <p className="mt-2 text-xs text-red-400">{twoFAError}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Section Content Router                                             */
/* ------------------------------------------------------------------ */
function SectionContent({ section }: { section: SectionId }) {
  switch (section) {
    case "mailboxes":
      return <MailboxSettings />;
    case "bulk-import":
      return <BulkImport />;
    case "team":
      return <TeamSettings />;
    case "api-keys":
      return <ApiKeySettings />;
    case "mcp":
      return <McpSettings />;
    case "general":
      return <GeneralSettings />;
    case "filters":
      return <FiltersRulesSettings />;
    case "signatures":
      return <SignaturesSettings />;
    case "notifications":
      return <NotificationsSettings />;
    case "appearance":
      return <AppearanceSettings />;
    case "security":
      return <SecuritySettings />;
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/*  Settings Modal                                                     */
/* ------------------------------------------------------------------ */
export default function SettingsModal() {
  const settingsOpen = useAppStore((s) => s.settingsOpen);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);
  const logout = useAppStore((s) => s.logout);
  const [activeSection, setActiveSection] = useState<SectionId>("mailboxes");

  const handleClose = useCallback(() => {
    setSettingsOpen(false);
  }, [setSettingsOpen]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") handleClose();
    }
    if (settingsOpen) {
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
  }, [settingsOpen, handleClose]);

  return (
    <AnimatePresence>
      {settingsOpen && (
        <motion.div
          key="settings-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-bg/80 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="glass relative flex h-[90vh] w-[90vw] max-w-[1200px] overflow-hidden rounded-2xl"
          >
            {/* Left sidebar */}
            <aside className="flex w-[240px] flex-col border-r border-border bg-surface/40 p-4">
              <div className="mb-6 flex items-center justify-between">
                <h2 className="brand-gradient-text text-lg font-semibold">
                  Settings
                </h2>
                <button
                  onClick={handleClose}
                  className="rounded-lg p-1.5 text-muted transition-glass hover:bg-white/5 hover:text-white"
                  aria-label="Close settings"
                >
                  <X size={18} />
                </button>
              </div>

              <nav className="flex flex-col gap-1 flex-1 min-h-0 overflow-y-auto">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveSection(item.id)}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-glass ${
                        isActive
                          ? "bg-blue-500/15 font-medium text-white"
                          : "text-muted hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? "text-blue-400" : ""
                        }`}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Logout */}
              <button
                onClick={logout}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-muted hover:bg-red-500/10 hover:text-red-400 transition-glass mt-2"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Sign Out</span>
              </button>
            </aside>

            {/* Right content area */}
            <main className="flex flex-1 flex-col overflow-hidden">
              <header className="flex items-center border-b border-border px-8 py-4">
                <h1 className="text-xl font-semibold text-white">
                  {navItems.find((n) => n.id === activeSection)?.label}
                </h1>
              </header>
              <div className="flex-1 min-h-0 overflow-y-auto p-8">
                <SectionContent section={activeSection} />
              </div>
            </main>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
