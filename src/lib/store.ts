import { create } from 'zustand';
import { NavItem, UserRole, Mailbox, Thread, Message, TeamMember, Invitation, ApiKey } from './types';
import { api } from './api';

// ─── Mapping helpers ──────────────────────────────────────────────────

const mailboxColors = ['#2563EB', '#7C3AED', '#4F46E5', '#059669', '#DC2626', '#D97706'];

function mapMailbox(raw: any, idx: number): Mailbox {
  return {
    id: raw.id,
    email: raw.email,
    displayName: raw.displayName,
    provider: raw.authType === 'OAUTH2' ? 'OAuth2' : raw.imapHost?.includes('gmail') ? 'Google Workspace' : raw.imapHost?.includes('outlook') ? 'Microsoft 365' : 'IMAP/SMTP',
    imapHost: raw.imapHost,
    smtpHost: raw.smtpHost,
    status: (raw.status || 'synced').toLowerCase().replace('needs_reauth', 'needs-reauth') as Mailbox['status'],
    color: raw.color || mailboxColors[idx % mailboxColors.length],
    unreadCount: raw.unreadCount ?? 0,
    lastSyncedAt: raw.lastSyncedAt ?? raw.createdAt ?? new Date().toISOString(),
  };
}

function mapMessage(raw: any): Message {
  let toRecipients: { name: string; email: string }[] = [];
  try {
    const parsed = typeof raw.toRecipients === 'string' ? JSON.parse(raw.toRecipients) : raw.toRecipients;
    toRecipients = Array.isArray(parsed) ? parsed.map((t: any) => typeof t === 'string' ? { name: t, email: t } : { name: t.name || t.email, email: t.email }) : [];
  } catch { toRecipients = []; }

  let ccRecipients: { name: string; email: string }[] | undefined;
  try {
    const parsed = typeof raw.ccRecipients === 'string' ? JSON.parse(raw.ccRecipients) : raw.ccRecipients;
    if (parsed && Array.isArray(parsed)) {
      ccRecipients = parsed.map((c: any) => typeof c === 'string' ? { name: c, email: c } : { name: c.name || c.email, email: c.email });
    }
  } catch { ccRecipients = undefined; }

  let labels: string[] = [];
  try {
    labels = typeof raw.labels === 'string' ? JSON.parse(raw.labels) : (Array.isArray(raw.labels) ? raw.labels : []);
  } catch { labels = []; }

  return {
    id: raw.id,
    mailboxId: raw.mailboxId,
    threadId: raw.threadId || raw.id,
    from: { name: raw.fromName || 'Unknown', email: raw.fromEmail || '' },
    to: toRecipients,
    cc: ccRecipients,
    subject: raw.subject || '(No subject)',
    snippet: raw.snippet || '',
    body: raw.body || raw.snippet || '',
    folder: raw.folder || 'INBOX',
    isDraft: raw.isDraft ?? false,
    labels,
    isRead: raw.isRead ?? true,
    isStarred: raw.isStarred ?? false,
    hasAttachments: raw.hasAttachments ?? false,
    receivedAt: raw.receivedAt ?? new Date().toISOString(),
    msgid: raw.msgid || undefined,
    attachments: raw.attachments,
  };
}

function mapTeamMember(raw: any): TeamMember {
  return {
    id: raw.id,
    name: raw.name || 'Unknown',
    email: raw.email || '',
    role: (raw.role || 'member').toLowerCase() as UserRole,
    status: 'active' as const,
    invitedAt: raw.createdAt || new Date().toISOString(),
    joinedAt: raw.createdAt || null,
    lastActiveAt: raw.lastActiveAt || null,
  };
}

function mapInvitation(raw: any): Invitation {
  return {
    id: raw.id,
    email: raw.email || '',
    role: (raw.role || 'member').toLowerCase() as UserRole,
    invitedBy: raw.invitedBy || '',
    invitedAt: raw.createdAt || new Date().toISOString(),
    status: (raw.status || 'pending').toLowerCase() as Invitation['status'],
    token: raw.token || '',
  };
}

function mapApiKey(raw: any): ApiKey {
  return {
    id: raw.id,
    name: raw.name,
    scopes: raw.scopes || [],
    createdAt: raw.createdAt,
    lastUsedAt: raw.lastUsedAt || null,
    prefix: raw.keyPrefix || raw.prefix || '',
  };
}

// ─── Store ────────────────────────────────────────────────────────────

interface AppState {
  // Auth
  user: any | null;
  isAuthenticated: boolean;
  authLoading: boolean;
  authError: string | null;
  pendingOtp: { otpId: string; email: string; purpose: 'signup' | 'login' } | null;
  login: (email: string, password: string) => Promise<boolean>;
  signup: (name: string, email: string, password: string, orgName: string) => Promise<boolean>;
  verifyOtp: (code: string) => Promise<boolean>;
  resendOtp: () => Promise<void>;
  cancelOtp: () => void;
  setTwoFactorEnabled: (password: string, enabled: boolean) => Promise<boolean>;
  logout: () => void;
  checkAuth: () => Promise<void>;

  // Team
  teamMembers: TeamMember[];
  invitations: Invitation[];
  teamLoading: boolean;
  teamError: string | null;
  loadTeam: () => Promise<void>;
  inviteMember: (email: string, role: UserRole) => Promise<void>;
  updateMemberRole: (memberId: string, role: UserRole) => Promise<void>;
  removeMember: (memberId: string) => Promise<void>;
  revokeInvitation: (invitationId: string) => Promise<void>;

  // Mail
  mailboxes: Mailbox[];
  threads: Thread[];
  mailLoading: boolean;
  mailError: string | null;
  activeNav: NavItem;
  activeMailboxId: string | null;
  activeThreadId: string | null;
  loadMailboxes: () => Promise<void>;
  refreshMessages: () => Promise<void>;
  createMailbox: (data: any) => Promise<void>;
  deleteMailbox: (id: string) => Promise<void>;
  testMailboxConnection: (id: string) => Promise<{ imapOk: boolean; smtpOk: boolean; error?: string }>;
  setActiveNav: (nav: NavItem) => void;
  setActiveMailbox: (id: string | null) => void;
  setActiveThread: (id: string | null) => void;
  sendEmail: (data: { mailboxId: string; to: string[]; cc?: string[]; bcc?: string[]; subject: string; body: string; inReplyTo?: string; threadId?: string; references?: string; draftId?: string; attachments?: Array<{ filename: string; content: string; contentType: string }> }) => Promise<void>;
  loadFullMessage: (messageId: string) => Promise<void>;
  markMessage: (id: string, isRead: boolean) => Promise<void>;
  moveMessage: (id: string, targetFolder: string) => Promise<void>;
  deleteMessage: (id: string) => Promise<void>;
  toggleStar: (threadId: string) => void;
  saveDraft: (data: { draftId?: string; mailboxId: string; to?: string[]; cc?: string[]; bcc?: string[]; subject?: string; body?: string; attachments?: Array<{ filename: string; content: string; contentType: string }> }) => Promise<string | null>;
  updateLabels: (threadId: string, labels: string[]) => Promise<void>;

  // API Keys
  apiKeys: ApiKey[];
  apiKeysLoading: boolean;
  apiKeysError: string | null;
  loadApiKeys: () => Promise<void>;
  createApiKey: (name: string, scopes: string[]) => Promise<{ rawKey: string; key: ApiKey } | null>;
  revokeApiKey: (id: string) => Promise<void>;

  // UI
  composeOpen: boolean;
  composeDraft: { to?: string; cc?: string; subject?: string; body?: string; draftId?: string; mailboxId?: string } | null;
  commandPaletteOpen: boolean;
  settingsOpen: boolean;
  setComposeOpen: (open: boolean) => void;
  setComposeDraft: (draft: { to?: string; cc?: string; subject?: string; body?: string; draftId?: string; mailboxId?: string } | null) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  // ─── Auth ──────────────────────────────────────────────────
  user: null,
  isAuthenticated: false,
  authLoading: true,
  authError: null,

  pendingOtp: null,

  login: async (email: string, password: string) => {
    set({ authLoading: true, authError: null });
    try {
      const data = await api.login(email, password);

      if (data.requiresOtp && data.otpId && data.email) {
        set({ authLoading: false, pendingOtp: { otpId: data.otpId, email: data.email, purpose: 'login' } });
        return true;
      }

      const user = {
        ...data.user,
        role: (data.user.role || 'member').toLowerCase(),
        orgName: data.user.organization?.name || '',
      };
      set({ user, isAuthenticated: true, authLoading: false, pendingOtp: null });
      get().loadMailboxes();
      get().loadTeam();
      get().loadApiKeys();
      return true;
    } catch (e: any) {
      const msg = e.message || 'Login failed';
      if (msg.includes('Unauthorized') || msg.includes('Invalid')) {
        set({ authError: 'Invalid email or password', authLoading: false });
      } else {
        set({ authError: msg, authLoading: false });
      }
      return false;
    }
  },

  signup: async (name: string, email: string, password: string, orgName: string) => {
    set({ authLoading: true, authError: null });
    try {
      const data = await api.signup(name, email, password, orgName);
      set({ authLoading: false, pendingOtp: { otpId: data.otpId, email: data.email, purpose: 'signup' } });
      return true;
    } catch (e: any) {
      const msg = e.message || 'Signup failed';
      if (msg.includes('Password must contain')) {
        set({ authError: 'Password must contain at least one uppercase letter, one lowercase letter, and one number', authLoading: false });
      } else if (msg.includes('already exists')) {
        set({ authError: 'A user with this email already exists', authLoading: false });
      } else {
        set({ authError: msg, authLoading: false });
      }
      return false;
    }
  },

  verifyOtp: async (code: string) => {
    const { pendingOtp } = get();
    if (!pendingOtp) return false;
    set({ authLoading: true, authError: null });
    try {
      const data = pendingOtp.purpose === 'signup'
        ? await api.verifySignupOtp(pendingOtp.otpId, code)
        : await api.verifyLoginOtp(pendingOtp.otpId, code);
      const user = {
        ...data.user,
        role: (data.user.role || 'member').toLowerCase(),
        orgName: data.user.organization?.name || '',
      };
      set({ user, isAuthenticated: true, authLoading: false, pendingOtp: null });
      get().loadMailboxes();
      get().loadTeam();
      get().loadApiKeys();
      return true;
    } catch (e: any) {
      set({ authError: e.message || 'Invalid or expired code', authLoading: false });
      return false;
    }
  },

  resendOtp: async () => {
    const { pendingOtp } = get();
    if (!pendingOtp) return;
    set({ authError: null });
    try {
      const data = await api.resendOtp(pendingOtp.otpId);
      set({ pendingOtp: { ...pendingOtp, otpId: data.otpId } });
    } catch (e: any) {
      set({ authError: e.message || 'Failed to resend code' });
    }
  },

  cancelOtp: () => set({ pendingOtp: null, authError: null }),

  setTwoFactorEnabled: async (password: string, enabled: boolean) => {
    try {
      await api.setTwoFactorEnabled(password, enabled);
      set((state) => ({ user: state.user ? { ...state.user, twoFaEnabled: enabled } : state.user }));
      return true;
    } catch (e: any) {
      set({ authError: e.message || 'Failed to update two-factor setting' });
      return false;
    }
  },

  logout: () => {
    api.logout();
    set({
      user: null,
      isAuthenticated: false,
      authLoading: false,
      pendingOtp: null,
      mailboxes: [],
      threads: [],
      teamMembers: [],
      invitations: [],
      apiKeys: [],
      settingsOpen: false,
      composeOpen: false,
      composeDraft: null,
    });
  },

  checkAuth: async () => {
    set({ authLoading: true });
    if (!api.getToken()) {
      set({ authLoading: false, isAuthenticated: false });
      return;
    }
    try {
      const profile = await api.getProfile();
      const user = {
        ...profile,
        role: (profile.role || 'member').toLowerCase(),
        orgName: profile.organization?.name || '',
      };
      set({ user, isAuthenticated: true, authLoading: false });
      get().loadMailboxes();
      get().loadTeam();
      get().loadApiKeys();
    } catch {
      api.setToken(null);
      set({ authLoading: false, isAuthenticated: false, user: null });
    }
  },

  // ─── Team ──────────────────────────────────────────────────
  teamMembers: [],
  invitations: [],
  teamLoading: false,
  teamError: null,

  loadTeam: async () => {
    set({ teamLoading: true, teamError: null });
    try {
      const [members, invites] = await Promise.all([
        api.getTeamMembers(),
        api.getInvitations(),
      ]);
      set({
        teamMembers: (members || []).map(mapTeamMember),
        invitations: (invites || []).map(mapInvitation),
        teamLoading: false,
      });
    } catch (e: any) {
      set({ teamLoading: false, teamError: e.message || 'Failed to load team' });
    }
  },

  inviteMember: async (email: string, role: UserRole) => {
    set({ teamError: null });
    try {
      await api.inviteMember(email, role.toUpperCase());
      await get().loadTeam();
    } catch (e: any) {
      set({ teamError: e.message || 'Failed to invite member' });
      throw e;
    }
  },

  updateMemberRole: async (memberId: string, role: UserRole) => {
    set({ teamError: null });
    try {
      await api.updateMemberRole(memberId, role.toUpperCase());
      await get().loadTeam();
    } catch (e: any) {
      set({ teamError: e.message || 'Failed to update role' });
      throw e;
    }
  },

  removeMember: async (memberId: string) => {
    set({ teamError: null });
    try {
      await api.removeMember(memberId);
      await get().loadTeam();
    } catch (e: any) {
      set({ teamError: e.message || 'Failed to remove member' });
      throw e;
    }
  },

  revokeInvitation: async (invitationId: string) => {
    set({ teamError: null });
    try {
      await api.revokeInvitation(invitationId);
      await get().loadTeam();
    } catch (e: any) {
      set({ teamError: e.message || 'Failed to revoke invitation' });
      throw e;
    }
  },

  // ─── Mail ──────────────────────────────────────────────────
  mailboxes: [],
  threads: [],
  mailLoading: false,
  mailError: null,
  activeNav: 'inbox',
  activeMailboxId: null,
  activeThreadId: null,

  loadMailboxes: async () => {
    set({ mailLoading: true, mailError: null });
    try {
      const rawMailboxes = await api.getMailboxes();
      const mailboxes = (rawMailboxes || []).map(mapMailbox);
      set({ mailboxes, mailLoading: false });

      // Load INBOX and Sent messages for all mailboxes in parallel
      if (mailboxes.length > 0) {
        const inboxResults = await Promise.allSettled(
          mailboxes.map((mb) => api.getMessages(mb.id, 'INBOX'))
        );
        const sentResults = await Promise.allSettled(
          mailboxes.map((mb) => api.getMessages(mb.id, 'Sent'))
        );
        // Collect all messages across all mailboxes and folders
        const allMessages: Message[] = [];
        mailboxes.forEach((mb, idx) => {
          const inboxResult = inboxResults[idx];
          if (inboxResult.status === 'fulfilled' && inboxResult.value && inboxResult.value.length > 0) {
            allMessages.push(...inboxResult.value.map(mapMessage));
          }
          const sentResult = sentResults[idx];
          if (sentResult.status === 'fulfilled' && sentResult.value && sentResult.value.length > 0) {
            allMessages.push(...sentResult.value.map(mapMessage));
          }
        });
        // Group ALL messages by threadId globally (across mailboxes)
        const threadMap = new Map<string, Thread>();
        for (const msg of allMessages) {
          const tid = msg.threadId || msg.id;
          if (!threadMap.has(tid)) {
            threadMap.set(tid, {
              id: tid,
              subject: msg.subject,
              mailboxId: msg.mailboxId,
              folder: msg.folder,
              isDraft: msg.isDraft,
              labels: msg.labels,
              isRead: msg.isRead,
              isStarred: msg.isStarred,
              lastMessageAt: msg.receivedAt,
              participants: [{ name: msg.from.name, email: msg.from.email }],
              messages: [msg],
              snippet: msg.snippet,
            });
          } else {
            const thread = threadMap.get(tid)!;
            thread.messages.push(msg);
            // Update thread metadata with latest message
            if (new Date(msg.receivedAt) > new Date(thread.lastMessageAt)) {
              thread.lastMessageAt = msg.receivedAt;
              thread.snippet = msg.snippet;
              thread.subject = msg.subject;
            }
            // Add new participants
            if (!thread.participants.some((p) => p.email === msg.from.email)) {
              thread.participants.push({ name: msg.from.name, email: msg.from.email });
            }
          }
        }
        // Sort messages within each thread by receivedAt
        for (const thread of threadMap.values()) {
          thread.messages.sort((a, b) => new Date(a.receivedAt).getTime() - new Date(b.receivedAt).getTime());
        }
        set({ threads: Array.from(threadMap.values()) });
      }
    } catch (e: any) {
      set({ mailLoading: false, mailError: e.message || 'Failed to load mailboxes' });
    }
  },

  refreshMessages: async () => {
    const { mailboxes } = get();
    if (mailboxes.length === 0) return;
    try {
      const inboxResults = await Promise.allSettled(
        mailboxes.map((mb) => api.getMessages(mb.id, 'INBOX'))
      );
      const sentResults = await Promise.allSettled(
        mailboxes.map((mb) => api.getMessages(mb.id, 'Sent'))
      );
      const allMessages: Message[] = [];
      mailboxes.forEach((mb, idx) => {
        const inboxResult = inboxResults[idx];
        if (inboxResult.status === 'fulfilled' && inboxResult.value && inboxResult.value.length > 0) {
          allMessages.push(...inboxResult.value.map(mapMessage));
        }
        const sentResult = sentResults[idx];
        if (sentResult.status === 'fulfilled' && sentResult.value && sentResult.value.length > 0) {
          allMessages.push(...sentResult.value.map(mapMessage));
        }
      });
      const threadMap = new Map<string, Thread>();
      for (const msg of allMessages) {
        const tid = msg.threadId || msg.id;
        if (!threadMap.has(tid)) {
          threadMap.set(tid, {
            id: tid,
            subject: msg.subject,
            mailboxId: msg.mailboxId,
            folder: msg.folder,
            isDraft: msg.isDraft,
            labels: msg.labels,
            isRead: msg.isRead,
            isStarred: msg.isStarred,
            lastMessageAt: msg.receivedAt,
            participants: [{ name: msg.from.name, email: msg.from.email }],
            messages: [msg],
            snippet: msg.snippet,
          });
        } else {
          const thread = threadMap.get(tid)!;
          thread.messages.push(msg);
          if (new Date(msg.receivedAt) > new Date(thread.lastMessageAt)) {
            thread.lastMessageAt = msg.receivedAt;
            thread.snippet = msg.snippet;
            thread.subject = msg.subject;
          }
          if (!thread.participants.some((p) => p.email === msg.from.email)) {
            thread.participants.push({ name: msg.from.name, email: msg.from.email });
          }
        }
      }
      for (const thread of threadMap.values()) {
        thread.messages.sort((a, b) => new Date(a.receivedAt).getTime() - new Date(b.receivedAt).getTime());
      }
      set({ threads: Array.from(threadMap.values()) });
    } catch {}
  },

  createMailbox: async (data: any) => {
    set({ mailError: null });
    try {
      await api.createMailbox(data);
      await get().loadMailboxes();
    } catch (e: any) {
      set({ mailError: e.message || 'Failed to create mailbox' });
      throw e;
    }
  },

  deleteMailbox: async (id: string) => {
    set({ mailError: null });
    try {
      await api.deleteMailbox(id);
      await get().loadMailboxes();
    } catch (e: any) {
      set({ mailError: e.message || 'Failed to delete mailbox' });
      throw e;
    }
  },

  testMailboxConnection: async (id: string) => {
    return api.testMailboxConnection(id);
  },

  sendEmail: async (data) => {
    set({ mailError: null });
    try {
      await api.sendEmail(data);
      // Refresh messages after sending to show the sent copy
      await get().refreshMessages();
    } catch (e: any) {
      set({ mailError: e.message || 'Failed to send email' });
      throw e;
    }
  },

  saveDraft: async (data) => {
    set({ mailError: null });
    try {
      const { draftId, ...rest } = data;
      const result = draftId
        ? await api.updateDraft(draftId, rest)
        : await api.saveDraft(rest);
      await get().refreshMessages();
      return result.id;
    } catch (e: any) {
      set({ mailError: e.message || 'Failed to save draft' });
      return null;
    }
  },

  updateLabels: async (threadId: string, labels: string[]) => {
    try {
      await api.updateLabels(threadId, labels);
      set((state) => ({
        threads: state.threads.map((t) =>
          t.id === threadId ? { ...t, labels } : t
        ),
      }));
    } catch (e: any) {
      set({ mailError: e.message || 'Failed to update labels' });
    }
  },

  loadFullMessage: async (messageId: string) => {
    try {
      const raw = await api.getMessage(messageId);
      const fullMsg = mapMessage(raw);
      // Update the message body in the threads
      set((state) => ({
        threads: state.threads.map((t) => ({
          ...t,
          messages: t.messages.map((m) => m.id === messageId ? { ...m, body: fullMsg.body } : m),
        })),
      }));
    } catch {}
  },

  markMessage: async (id: string, isRead: boolean) => {
    try {
      await api.markMessage(id, isRead);
      // Optimistically update local state
      set((state) => ({
        threads: state.threads.map((t) => ({
          ...t,
          isRead: t.messages.some((m) => m.id === id) ? isRead : t.isRead,
          messages: t.messages.map((m) => m.id === id ? { ...m, isRead } : m),
        })),
      }));
    } catch {}
  },

  moveMessage: async (id: string, targetFolder: string) => {
    try {
      await api.moveMessage(id, targetFolder);
      // Remove the message from current view
      set((state) => ({
        threads: state.threads.filter((t) => !t.messages.some((m) => m.id === id)),
      }));
    } catch {}
  },

  deleteMessage: async (id: string) => {
    try {
      await api.deleteMessage(id);
      set((state) => ({
        threads: state.threads.filter((t) => !t.messages.some((m) => m.id === id)),
      }));
    } catch {}
  },

  setActiveNav: (nav) => set({ activeNav: nav, activeThreadId: null }),
  setActiveMailbox: (id) => set({ activeMailboxId: id, activeThreadId: null }),
  setActiveThread: (id) => set({ activeThreadId: id }),

  // ─── API Keys ─────────────────────────────────────────────
  apiKeys: [],
  apiKeysLoading: false,
  apiKeysError: null,

  loadApiKeys: async () => {
    set({ apiKeysLoading: true, apiKeysError: null });
    try {
      const rawKeys = await api.getApiKeys();
      set({ apiKeys: (rawKeys || []).map(mapApiKey), apiKeysLoading: false });
    } catch (e: any) {
      set({ apiKeysLoading: false, apiKeysError: e.message || 'Failed to load API keys' });
    }
  },

  createApiKey: async (name: string, scopes: string[]) => {
    set({ apiKeysError: null });
    try {
      const result = await api.createApiKey(name, scopes);
      await get().loadApiKeys();
      return result;
    } catch (e: any) {
      set({ apiKeysError: e.message || 'Failed to create API key' });
      return null;
    }
  },

  revokeApiKey: async (id: string) => {
    set({ apiKeysError: null });
    try {
      await api.revokeApiKey(id);
      await get().loadApiKeys();
    } catch (e: any) {
      set({ apiKeysError: e.message || 'Failed to revoke API key' });
      throw e;
    }
  },

  // ─── UI ────────────────────────────────────────────────────
  composeOpen: false,
  composeDraft: null,
  commandPaletteOpen: false,
  settingsOpen: false,
  setComposeOpen: (open) => set({ composeOpen: open }),
  setComposeDraft: (draft) => set({ composeDraft: draft }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setSettingsOpen: (open) => set({ settingsOpen: open }),
  toggleStar: (threadId) => {
    const thread = get().threads.find((t) => t.id === threadId);
    if (!thread) return;
    const newStarred = !thread.isStarred;
    // Optimistically update local state
    set((state) => ({
      threads: state.threads.map((t) =>
        t.id === threadId ? { ...t, isStarred: newStarred } : t
      ),
    }));
    // Persist to backend
    const msg = thread.messages[0];
    if (msg) {
      api.toggleStar(msg.id).catch(() => {});
    }
  },
}));
