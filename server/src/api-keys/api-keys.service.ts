import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';

const KEY_PREFIX = 'uq_'; // Uniqentic key prefix
const KEY_BYTES = 32; // 256-bit random key

@Injectable()
export class ApiKeysService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Generate a new API key for an organization.
   * The raw key is returned only once; only the bcrypt hash is stored.
   */
  async create(
    orgId: string,
    userId: string,
    name: string,
    scopes: string[],
  ) {
    // Generate a cryptographically random key
    const rawKey = KEY_PREFIX + crypto.randomBytes(KEY_BYTES).toString('hex');
    const keyPrefix = rawKey.substring(0, 8); // e.g. "uq_a1b2c3"
    const keyHash = await bcrypt.hash(rawKey, 12);

    const apiKey = await this.prisma.apiKey.create({
      data: {
        orgId,
        userId,
        name,
        keyHash,
        keyPrefix,
        scopes,
        expiresAt: null, // No expiration by default; can be set later
      },
    });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        orgId,
        actorId: userId,
        action: 'api_key.created',
        target: apiKey.id,
        details: `Created API key "${name}" with scopes: ${scopes.join(', ')}`,
      },
    });

    return {
      id: apiKey.id,
      name: apiKey.name,
      keyPrefix: apiKey.keyPrefix,
      scopes: apiKey.scopes,
      createdAt: apiKey.createdAt,
      // The raw key is returned ONLY on creation
      rawKey,
    };
  }

  /**
   * List all API keys for an organization.
   * Returns identifying info but never the full key.
   */
  async findAll(orgId: string) {
    return this.prisma.apiKey.findMany({
      where: { orgId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        scopes: true,
        lastUsedAt: true,
        expiresAt: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
  }

  /**
   * Revoke (delete) an API key.
   */
  async revoke(orgId: string, keyId: string, actorId: string) {
    const apiKey = await this.prisma.apiKey.findFirst({
      where: { id: keyId, orgId },
    });
    if (!apiKey) {
      throw new NotFoundException(`API key "${keyId}" not found`);
    }

    await this.prisma.apiKey.delete({ where: { id: keyId } });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        orgId,
        actorId,
        action: 'api_key.revoked',
        target: keyId,
        details: `Revoked API key "${apiKey.name}"`,
      },
    });

    return { revoked: true };
  }

  /**
   * Validate a raw API key by comparing against stored hashes.
   * This iterates over candidate keys matching the prefix, then
   * uses bcrypt comparison. On success, updates lastUsedAt.
   */
  async validate(rawKey: string) {
    if (!rawKey.startsWith(KEY_PREFIX)) {
      return null;
    }

    const prefix = rawKey.substring(0, 8);

    // Find all keys with matching prefix
    const candidates = await this.prisma.apiKey.findMany({
      where: { keyPrefix: prefix },
    });

    for (const candidate of candidates) {
      const match = await bcrypt.compare(rawKey, candidate.keyHash);
      if (match) {
        // Check expiration
        if (candidate.expiresAt && candidate.expiresAt < new Date()) {
          return null;
        }

        // Update lastUsedAt
        await this.prisma.apiKey.update({
          where: { id: candidate.id },
          data: { lastUsedAt: new Date() },
        });

        return candidate;
      }
    }

    return null;
  }
}
