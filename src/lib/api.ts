const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

class ApiClient {
  private token: string | null = null;

  constructor() {
    this.token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
  }

  setToken(token: string | null) {
    this.token = token;
    if (typeof window !== 'undefined') {
      if (token) {
        localStorage.setItem('auth_token', token);
      } else {
        localStorage.removeItem('auth_token');
      }
    }
  }

  getToken(): string | null {
    return this.token;
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
    });

    if (res.status === 401) {
      this.setToken(null);
      throw new Error('Unauthorized');
    }

    if (!res.ok) {
      const body = await res.json().catch(() => ({ message: res.statusText }));
      throw new Error(body.message || `HTTP ${res.status}`);
    }

    return res.json();
  }

  // ─── Auth ──────────────────────────────────────────────────
  async login(email: string, password: string) {
    // Either { accessToken, user } (2FA off) or { requiresOtp: true, otpId, email } (2FA on).
    const data = await this.request<{ accessToken?: string; user?: any; requiresOtp?: boolean; otpId?: string; email?: string }>('/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (data.accessToken) this.setToken(data.accessToken);
    return data;
  }

  async signup(name: string, email: string, password: string, orgName: string) {
    // Signup no longer logs in directly — it returns an otpId to verify.
    return this.request<{ otpId: string; email: string; message: string }>('/v1/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, orgName }),
    });
  }

  async verifySignupOtp(otpId: string, code: string) {
    const data = await this.request<{ accessToken: string; user: any }>('/v1/auth/verify-signup-otp', {
      method: 'POST',
      body: JSON.stringify({ otpId, code }),
    });
    this.setToken(data.accessToken);
    return data;
  }

  async verifyLoginOtp(otpId: string, code: string) {
    const data = await this.request<{ accessToken: string; user: any }>('/v1/auth/verify-login-otp', {
      method: 'POST',
      body: JSON.stringify({ otpId, code }),
    });
    this.setToken(data.accessToken);
    return data;
  }

  async resendOtp(otpId: string) {
    return this.request<{ otpId: string }>('/v1/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify({ otpId }),
    });
  }

  async setTwoFactorEnabled(password: string, enabled: boolean) {
    return this.request<{ id: string; twoFaEnabled: boolean }>('/v1/auth/2fa', {
      method: 'POST',
      body: JSON.stringify({ password, enabled }),
    });
  }

  async getProfile() {
    return this.request<{ id: string; email: string; name: string; role: string; orgId: string; organization: any }>('/v1/auth/me');
  }

  async logout() {
    try {
      await this.request('/v1/auth/logout', { method: 'POST' });
    } catch {}
    this.setToken(null);
  }

  async inviteMember(email: string, role: string) {
    return this.request('/v1/auth/invite', {
      method: 'POST',
      body: JSON.stringify({ email, role }),
    });
  }

  // ─── Mailboxes ────────────────────────────────────────────
  async getMailboxes() {
    return this.request<any[]>('/v1/mailboxes');
  }

  async createMailbox(data: any) {
    return this.request('/v1/mailboxes', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async testMailboxConnection(id: string) {
    return this.request<{ imapOk: boolean; smtpOk: boolean; error?: string }>(`/v1/mailboxes/${id}/test`, {
      method: 'POST',
    });
  }

  async getMailboxHealth(id: string) {
    return this.request(`/v1/mailboxes/${id}/health`);
  }

  async deleteMailbox(id: string) {
    return this.request(`/v1/mailboxes/${id}`, { method: 'DELETE' });
  }

  // ─── Messages ────────────────────────────────────────────
  async getMessages(mailboxId: string, folder: string = 'INBOX', cursor?: string, limit: number = 50) {
    const params = new URLSearchParams({ folder, limit: String(limit) });
    if (cursor) params.set('cursor', cursor);
    const data = await this.request<{ items: any[]; nextCursor: string | null; hasMore: boolean } | any[]>(`/v1/mailboxes/${mailboxId}/messages?${params}`);
    return Array.isArray(data) ? data : (data.items ?? []);
  }

  async getMessage(id: string) {
    return this.request(`/v1/messages/${id}`);
  }

  async searchMessages(query: string, mailboxId?: string) {
    const params = new URLSearchParams({ q: query });
    if (mailboxId) params.set('mailboxId', mailboxId);
    return this.request(`/v1/messages/search?${params}`);
  }

  async sendEmail(data: any) {
    return this.request('/v1/messages/send', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async saveDraft(data: any) {
    return this.request<{ id: string }>('/v1/messages/draft', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateDraft(id: string, data: any) {
    return this.request<{ id: string }>(`/v1/messages/draft/${id}`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateLabels(threadId: string, labels: string[]) {
    return this.request(`/v1/messages/thread/${threadId}/labels`, {
      method: 'POST',
      body: JSON.stringify({ labels }),
    });
  }

  async markMessage(id: string, isRead: boolean) {
    return this.request(`/v1/messages/${id}/mark`, {
      method: 'POST',
      body: JSON.stringify({ isRead }),
    });
  }

  async moveMessage(id: string, targetFolder: string) {
    return this.request(`/v1/messages/${id}/move`, {
      method: 'POST',
      body: JSON.stringify({ targetFolder }),
    });
  }

  async deleteMessage(id: string) {
    return this.request(`/v1/messages/${id}`, { method: 'DELETE' });
  }

  async toggleStar(id: string) {
    return this.request(`/v1/messages/${id}/star`, {
      method: 'POST',
    });
  }

  // ─── Team ────────────────────────────────────────────────
  async getTeamMembers() {
    return this.request<any[]>('/v1/team/members');
  }

  async getInvitations() {
    return this.request<any[]>('/v1/team/invitations');
  }

  async updateMemberRole(memberId: string, role: string) {
    return this.request(`/v1/team/members/${memberId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  }

  async removeMember(memberId: string) {
    return this.request(`/v1/team/members/${memberId}`, { method: 'DELETE' });
  }

  async revokeInvitation(invitationId: string) {
    return this.request(`/v1/team/invitations/${invitationId}/revoke`, { method: 'PATCH' });
  }

  // ─── API Keys ────────────────────────────────────────────
  async getApiKeys() {
    return this.request<any[]>('/v1/api-keys');
  }

  async createApiKey(name: string, scopes: string[]) {
    return this.request<{ rawKey: string; key: any }>('/v1/api-keys', {
      method: 'POST',
      body: JSON.stringify({ name, scopes }),
    });
  }

  async revokeApiKey(id: string) {
    return this.request(`/v1/api-keys/${id}`, { method: 'DELETE' });
  }
}

export const api = new ApiClient();
