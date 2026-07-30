"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  UserPlus,
  Shield,
  Mail,
  MoreHorizontal,
  Trash2,
  Clock,
  CheckCircle2,
  XCircle,
  Send,
  X,
  ChevronDown,
  Users,
  Crown,
  UserCog,
  Eye,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { UserRole } from "@/lib/types";

const roleConfig: Record<UserRole, { label: string; color: string; icon: React.ReactNode }> = {
  owner: { label: "Owner", color: "bg-amber-500/15 text-amber-300 border-amber-500/20", icon: <Crown size={12} /> },
  admin: { label: "Admin", color: "bg-blue-500/15 text-blue-300 border-blue-500/20", icon: <Shield size={12} /> },
  member: { label: "Member", color: "bg-violet-500/15 text-violet-300 border-violet-500/20", icon: <UserCog size={12} /> },
  viewer: { label: "Viewer", color: "bg-emerald-500/15 text-emerald-300 border-emerald-500/20", icon: <Eye size={12} /> },
};

const roleDescriptions: Record<UserRole, string> = {
  owner: "Full access including billing and org settings. Cannot be removed.",
  admin: "Manage mailboxes, invite members, configure API keys & MCP.",
  member: "Read and send email across assigned mailboxes. Manage own labels & filters.",
  viewer: "Read-only access to assigned mailboxes. Cannot send or modify.",
};

export default function TeamSettings() {
  const {
    teamMembers,
    invitations,
    user,
    inviteMember,
    updateMemberRole,
    removeMember,
    revokeInvitation,
    teamError,
  } = useAppStore();

  const [showInviteForm, setShowInviteForm] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<UserRole>("member");
  const [inviteSent, setInviteSent] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [menuOpen, setMenuOpen] = useState<string | null>(null);

  const activeMembers = teamMembers.filter((m) => m.status === "active");
  const pendingInvitations = invitations.filter((i) => i.status === "pending");

  const handleInvite = async () => {
    if (!inviteEmail.trim()) return;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(inviteEmail.trim())) {
      setInviteError("Please enter a valid email address");
      return;
    }
    setInviteError("");
    try {
      await inviteMember(inviteEmail, inviteRole);
      setInviteSent(true);
      setInviteEmail("");
      setTimeout(() => {
        setInviteSent(false);
        setShowInviteForm(false);
      }, 2000);
    } catch (err: any) {
      setInviteError(err.message || "Failed to send invitation");
    }
  };

  const canManage = user?.role === "owner" || user?.role === "admin";

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-base font-semibold text-white">Team & Invitations</h3>
          <p className="text-xs text-muted mt-1">
            Invite staff via email and manage their access roles
          </p>
        </div>
        {canManage && (
          <button
            onClick={() => setShowInviteForm(!showInviteForm)}
            className="flex items-center gap-2 px-4 py-2 brand-gradient rounded-xl text-white text-sm font-semibold shadow-lg shadow-blue-500/20"
          >
            <UserPlus size={16} />
            Invite Member
          </button>
        )}
      </div>

      {/* Invite Form */}
      <AnimatePresence>
        {showInviteForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden mb-6"
          >
            <div className="glass-subtle glass-edge rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-sm font-semibold text-white">Invite by Email</h4>
                <button
                  onClick={() => setShowInviteForm(false)}
                  className="p-1.5 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="flex gap-3 mb-4">
                <div className="flex-1 relative">
                  <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted/50" />
                  <input
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className="w-full bg-white/[0.04] border border-border/50 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white outline-none focus:border-blue-500/50 transition-colors placeholder-muted/40"
                    placeholder="colleague@company.com"
                  />
                </div>
                <div className="relative">
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as UserRole)}
                    className="bg-white/[0.04] border border-border/50 rounded-xl px-3 py-2.5 text-sm text-white outline-none appearance-none pr-8 focus:border-blue-500/50 transition-colors"
                  >
                    <option value="admin" className="bg-surface">Admin</option>
                    <option value="member" className="bg-surface">Member</option>
                    <option value="viewer" className="bg-surface">Viewer</option>
                  </select>
                  <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                </div>
              </div>

              {/* Role descriptions */}
              <div className="glass-subtle rounded-xl p-3 mb-4">
                <p className="text-xs text-muted/60 mb-2">Permissions for <span className="text-white font-medium">{roleConfig[inviteRole].label}</span> role:</p>
                <p className="text-xs text-muted">{roleDescriptions[inviteRole]}</p>
              </div>

              {inviteError && (
                <p className="text-xs text-red-400 mb-3">{inviteError}</p>
              )}

              {inviteSent ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex items-center gap-2 text-emerald-400 text-sm"
                >
                  <CheckCircle2 size={16} />
                  Invitation sent successfully!
                </motion.div>
              ) : (
                <button
                  onClick={handleInvite}
                  className="flex items-center gap-2 px-4 py-2 brand-gradient rounded-xl text-white text-sm font-semibold"
                >
                  <Send size={14} />
                  Send Invitation
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Team Error */}
      {teamError && (
        <div className="glass-subtle glass-edge rounded-xl p-3 mb-4 border border-red-500/20">
          <p className="text-xs text-red-400">{teamError}</p>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="glass-subtle glass-edge rounded-xl p-4 text-center">
          <div className="text-2xl font-semibold text-white">{activeMembers.length}</div>
          <div className="text-xs text-muted mt-1">Active Members</div>
        </div>
        <div className="glass-subtle glass-edge rounded-xl p-4 text-center">
          <div className="text-2xl font-semibold text-blue-400">{pendingInvitations.length}</div>
          <div className="text-xs text-muted mt-1">Pending Invites</div>
        </div>
        <div className="glass-subtle glass-edge rounded-xl p-4 text-center">
          <div className="text-2xl font-semibold text-violet-400">{teamMembers.filter((m) => m.role === "admin" || m.role === "owner").length}</div>
          <div className="text-xs text-muted mt-1">Admins</div>
        </div>
      </div>

      {/* Pending Invitations */}
      {pendingInvitations.length > 0 && (
        <div className="mb-6">
          <h4 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
            <Clock size={14} className="text-blue-400" />
            Pending Invitations
          </h4>
          <div className="space-y-2">
            {pendingInvitations.map((inv) => (
              <div
                key={inv.id}
                className="glass-subtle glass-edge rounded-xl px-4 py-3 flex items-center gap-3"
              >
                <div className="w-8 h-8 rounded-full bg-blue-500/10 flex items-center justify-center">
                  <Mail size={14} className="text-blue-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white truncate">{inv.email}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full border ${roleConfig[inv.role]?.color || "bg-white/5 text-muted border-white/10"}`}>
                      {roleConfig[inv.role]?.label || inv.role}
                    </span>
                    <span className="text-[10px] text-muted/50">
                      Invited {new Date(inv.invitedAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                {canManage && (
                  <button
                    onClick={() => revokeInvitation(inv.id)}
                    className="p-1.5 rounded-lg text-muted hover:text-red-400 hover:bg-red-500/10 transition-glass"
                    title="Revoke invitation"
                  >
                    <XCircle size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Team Members */}
      <div>
        <h4 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
          <Users size={14} className="text-violet-400" />
          Team Members
        </h4>
        <div className="space-y-2">
          {activeMembers.map((member) => (
            <div
              key={member.id}
              className="glass-subtle glass-edge rounded-xl px-4 py-3 flex items-center gap-3"
            >
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold text-white shrink-0"
                style={{
                  background: member.role === "owner"
                    ? "linear-gradient(120deg, #2563EB, #7C3AED)"
                    : member.role === "admin"
                    ? "#2563EB"
                    : member.role === "member"
                    ? "#4F46E5"
                    : "#059669",
                }}
              >
                {member.name[0]}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-white font-medium truncate">{member.name}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full border inline-flex items-center gap-1 ${roleConfig[member.role]?.color || "bg-white/5 text-muted border-white/10"}`}>
                    {roleConfig[member.role]?.icon}
                    {roleConfig[member.role]?.label || member.role}
                  </span>
                </div>
                <p className="text-xs text-muted truncate">{member.email}</p>
                {member.lastActiveAt && (
                  <p className="text-[10px] text-muted/40 mt-0.5">
                    Last active {new Date(member.lastActiveAt).toLocaleDateString()}
                  </p>
                )}
              </div>

              {/* Actions */}
              {canManage && member.role !== "owner" && (
                <div className="relative">
                  <button
                    onClick={() => setMenuOpen(menuOpen === member.id ? null : member.id)}
                    className="p-1.5 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-glass"
                  >
                    <MoreHorizontal size={16} />
                  </button>
                  <AnimatePresence>
                    {menuOpen === member.id && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: -4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: -4 }}
                        className="absolute right-0 top-full mt-1 z-50 glass rounded-xl py-1 min-w-[160px] shadow-xl border border-white/10"
                      >
                        <div className="px-3 py-1 text-[10px] uppercase tracking-wider text-muted/50 font-medium">
                          Change Role
                        </div>
                        {(["admin", "member", "viewer"] as UserRole[]).map((role) => (
                          <button
                            key={role}
                            onClick={() => {
                              if (member.role !== role && !window.confirm(`Change role to ${roleConfig[role].label}?`)) return;
                              updateMemberRole(member.id, role);
                              setMenuOpen(null);
                            }}
                            className={`w-full flex items-center gap-2 px-3 py-1.5 text-sm transition-colors ${
                              member.role === role
                                ? "text-blue-400 bg-blue-500/10"
                                : "text-muted hover:text-white hover:bg-white/5"
                            }`}
                          >
                            {roleConfig[role].icon}
                            {roleConfig[role].label}
                          </button>
                        ))}
                        <div className="h-px bg-border/50 my-1" />
                        <button
                          onClick={() => {
                            if (!window.confirm('Are you sure you want to remove this member?')) return;
                            removeMember(member.id);
                            setMenuOpen(null);
                          }}
                          className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                          <Trash2 size={14} />
                          Remove Member
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Role Legend */}
      <div className="mt-6 glass-subtle glass-edge rounded-2xl p-5">
        <h4 className="text-sm font-semibold text-white mb-3">Role Permissions</h4>
        <div className="space-y-3">
          {(Object.entries(roleConfig) as [UserRole, typeof roleConfig.owner][]).map(([role, config]) => (
            <div key={role} className="flex items-start gap-3">
              <span className={`text-[10px] px-2 py-0.5 rounded-full border shrink-0 mt-0.5 inline-flex items-center gap-1 ${config.color}`}>
                {config.icon}
                {config.label}
              </span>
              <p className="text-xs text-muted">{roleDescriptions[role]}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
