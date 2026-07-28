import { create } from 'zustand';
import { Mailbox, Thread, NavItem, User, TeamMember, Invitation } from './types';
import { mockMailboxes, mockThreads, mockTeamMembers, mockInvitations } from './mock-data';

interface AppState {
  // Auth
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => boolean;
  signup: (name: string, email: string, password: string, orgName: string) => boolean;
  logout: () => void;

  // Team
  teamMembers: TeamMember[];
  invitations: Invitation[];
  inviteMember: (email: string, role: TeamMember['role']) => void;
  updateMemberRole: (memberId: string, role: TeamMember['role']) => void;
  removeMember: (memberId: string) => void;
  revokeInvitation: (invitationId: string) => void;

  // Mail
  mailboxes: Mailbox[];
  threads: Thread[];
  activeNav: NavItem;
  activeMailboxId: string | null;
  activeThreadId: string | null;
  composeOpen: boolean;
  commandPaletteOpen: boolean;
  settingsOpen: boolean;
  setActiveNav: (nav: NavItem) => void;
  setActiveMailbox: (id: string | null) => void;
  setActiveThread: (id: string | null) => void;
  setComposeOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  toggleRead: (threadId: string) => void;
  toggleStar: (threadId: string) => void;
}

export const useAppStore = create<AppState>((set) => ({
  // Auth
  user: null,
  isAuthenticated: false,
  login: (email: string, _password: string) => {
    const user: User = {
      id: 'user-1',
      name: email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
      email,
      role: 'owner',
      orgId: 'org-1',
      orgName: 'Uniqentic Inc.',
      createdAt: '2026-01-15T10:00:00Z',
      lastActiveAt: new Date().toISOString(),
    };
    set({ user, isAuthenticated: true });
    return true;
  },
  signup: (name: string, email: string, _password: string, orgName: string) => {
    const user: User = {
      id: 'user-' + Date.now(),
      name,
      email,
      role: 'owner',
      orgId: 'org-' + Date.now(),
      orgName,
      createdAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
    };
    set({ user, isAuthenticated: true });
    return true;
  },
  logout: () => set({ user: null, isAuthenticated: false, settingsOpen: false }),

  // Team
  teamMembers: mockTeamMembers,
  invitations: mockInvitations,
  inviteMember: (email: string, role: TeamMember['role']) => {
    const invitation: Invitation = {
      id: 'inv-' + Date.now(),
      email,
      role,
      invitedBy: 'user-1',
      invitedAt: new Date().toISOString(),
      status: 'pending',
      token: 'tok_' + Math.random().toString(36).slice(2, 10),
    };
    set((state) => ({
      invitations: [...state.invitations, invitation],
    }));
  },
  updateMemberRole: (memberId: string, role: TeamMember['role']) => {
    set((state) => ({
      teamMembers: state.teamMembers.map((m) =>
        m.id === memberId ? { ...m, role } : m
      ),
    }));
  },
  removeMember: (memberId: string) => {
    set((state) => ({
      teamMembers: state.teamMembers.filter((m) => m.id !== memberId),
    }));
  },
  revokeInvitation: (invitationId: string) => {
    set((state) => ({
      invitations: state.invitations.map((inv) =>
        inv.id === invitationId ? { ...inv, status: 'revoked' as const } : inv
      ),
    }));
  },

  // Mail
  mailboxes: mockMailboxes,
  threads: mockThreads,
  activeNav: 'inbox',
  activeMailboxId: null,
  activeThreadId: null,
  composeOpen: false,
  commandPaletteOpen: false,
  settingsOpen: false,
  setActiveNav: (nav) => set({ activeNav: nav, activeThreadId: null }),
  setActiveMailbox: (id) => set({ activeMailboxId: id, activeThreadId: null }),
  setActiveThread: (id) => set({ activeThreadId: id }),
  setComposeOpen: (open) => set({ composeOpen: open }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setSettingsOpen: (open) => set({ settingsOpen: open }),
  toggleRead: (threadId) =>
    set((state) => ({
      threads: state.threads.map((t) =>
        t.id === threadId ? { ...t, isRead: !t.isRead } : t
      ),
    })),
  toggleStar: (threadId) =>
    set((state) => ({
      threads: state.threads.map((t) =>
        t.id === threadId ? { ...t, isStarred: !t.isStarred } : t
      ),
    })),
}));
