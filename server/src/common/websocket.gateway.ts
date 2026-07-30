import {
  WebSocketGateway as WSGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import * as jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret-change-me';

/**
 * WebSocket gateway for real-time event streaming.
 * Authenticates connections via JWT in the handshake.
 * Namespace: /v1/stream
 *
 * Events emitted:
 * - message.received  — new message arrived in a mailbox
 * - message.sent      — a queued message was sent successfully
 * - mailbox.status    — mailbox connection status changed
 */
@WSGateway({
  namespace: '/v1/stream',
  cors: {
    origin: process.env.CORS_ORIGIN ?? '*',
    methods: ['GET', 'POST'],
    credentials: true,
  },
  transports: ['websocket', 'polling'],
})
export class StreamGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(StreamGateway.name);

  /**
   * Track authenticated users by socket ID for targeted broadcasting.
   */
  private readonly authenticatedSockets = new Map<
    string,
    { userId: string; orgId: string }
  >();

  afterInit(server: Server) {
    this.logger.log('WebSocket gateway initialized on /v1/stream');

    // Set up the global event emitter bridge so IMAP worker can broadcast
    (globalThis as any).__wsEmit = (
      event: string,
      data: any,
    ) => {
      this.broadcastToOrg(data.orgId ?? data.mailboxId, event, data);
    };
  }

  async handleConnection(client: Socket) {
    this.logger.log(`Client connecting: ${client.id}`);

    // Extract JWT from handshake auth or query
    const token =
      client.handshake.auth?.token ??
      client.handshake.query?.token ??
      this.extractBearerToken(client);

    if (!token) {
      this.logger.warn(`No token provided for client ${client.id}, disconnecting`);
      client.emit('error', { message: 'Authentication required' });
      client.disconnect(true);
      return;
    }

    try {
      const payload = jwt.verify(token, JWT_SECRET) as {
        sub: string;
        email: string;
        orgId: string;
        role: string;
      };

      // Store authenticated user info
      this.authenticatedSockets.set(client.id, {
        userId: payload.sub,
        orgId: payload.orgId,
      });

      // Join organization-specific room for targeted broadcasts
      client.join(`org:${payload.orgId}`);
      client.join(`user:${payload.sub}`);

      this.logger.log(
        `Client ${client.id} authenticated as ${payload.email} (org: ${payload.orgId})`,
      );

      // Send initial connection confirmation
      client.emit('connected', {
        userId: payload.sub,
        orgId: payload.orgId,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      this.logger.warn(
        `Invalid token for client ${client.id}: ${err.message}, disconnecting`,
      );
      client.emit('error', { message: 'Invalid authentication token' });
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    const userInfo = this.authenticatedSockets.get(client.id);
    if (userInfo) {
      this.logger.log(
        `Client ${client.id} disconnected (user: ${userInfo.userId})`,
      );
      this.authenticatedSockets.delete(client.id);
    }
  }

  /**
   * Broadcast an event to all sockets belonging to an organization.
   */
  broadcastToOrg(orgId: string, event: string, data: any) {
    this.server.to(`org:${orgId}`).emit(event, {
      ...data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Broadcast an event to a specific user.
   */
  broadcastToUser(userId: string, event: string, data: any) {
    this.server.to(`user:${userId}`).emit(event, {
      ...data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Emit a message.received event to the organization.
   */
  emitMessageReceived(orgId: string, mailboxId: string, messageId: string) {
    this.broadcastToOrg(orgId, 'message.received', { mailboxId, messageId });
  }

  /**
   * Emit a message.sent event to the organization.
   */
  emitMessageSent(orgId: string, mailboxId: string, messageId: string) {
    this.broadcastToOrg(orgId, 'message.sent', { mailboxId, messageId });
  }

  /**
   * Emit a mailbox.status event to the organization.
   */
  emitMailboxStatus(
    orgId: string,
    mailboxId: string,
    status: string,
  ) {
    this.broadcastToOrg(orgId, 'mailbox.status', { mailboxId, status });
  }

  // ── Private helpers ──────────────────────────────────────────────

  /**
   * Extract Bearer token from the Authorization header in the handshake.
   */
  private extractBearerToken(client: Socket): string | null {
    const authHeader = client.request?.headers?.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.substring(7);
    }
    return null;
  }
}
