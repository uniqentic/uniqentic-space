export interface Mailbox {
  id: string;
  email: string;
  displayName: string;
  provider: string;
  imapHost: string;
  smtpHost: string;
  status: 'synced' | 'syncing' | 'needs-reauth' | 'error';
  color: string;
  unreadCount: number;
  lastSyncedAt: string;
}

export interface Message {
  id: string;
  mailboxId: string;
  threadId: string;
  msgid?: string;
  from: { name: string; email: string };
  to: { name: string; email: string }[];
  cc?: { name: string; email: string }[];
  subject: string;
  snippet: string;
  body: string;
  folder: string;
  isDraft: boolean;
  labels: string[];
  isRead: boolean;
  isStarred: boolean;
  hasAttachments: boolean;
  receivedAt: string;
  attachments?: { name: string; size: string; type: string }[];
}

export interface Thread {
  id: string;
  subject: string;
  messages: Message[];
  mailboxId: string;
  folder: string;
  isDraft: boolean;
  labels: string[];
  isRead: boolean;
  isStarred: boolean;
  lastMessageAt: string;
  participants: { name: string; email: string }[];
  snippet: string;
}

export interface ApiKey {
  id: string;
  name: string;
  scopes: ('read' | 'send' | 'manage-mailboxes' | 'admin')[];
  createdAt: string;
  lastUsedAt: string | null;
  prefix: string;
}

export interface Label {
  id: string;
  name: string;
  color: string;
  count: number;
}

export type NavItem =
  | 'inbox'
  | 'starred'
  | 'snoozed'
  | 'sent'
  | 'drafts'
  | 'scheduled'
  | 'spam'
  | 'trash'
  | 'archive';

export type UserRole = 'owner' | 'admin' | 'member' | 'viewer';

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  role: UserRole;
  orgId: string;
  orgName: string;
  createdAt: string;
  lastActiveAt: string;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'active' | 'invited' | 'suspended';
  invitedAt: string;
  joinedAt: string | null;
  lastActiveAt: string | null;
}

export interface Invitation {
  id: string;
  email: string;
  role: UserRole;
  invitedBy: string;
  invitedAt: string;
  status: 'pending' | 'accepted' | 'expired' | 'revoked';
  token: string;
}
