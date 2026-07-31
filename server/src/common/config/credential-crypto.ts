import * as crypto from 'crypto';
import { CREDENTIAL_ENCRYPTION_KEY_HEX } from './env';

const ALGORITHM = 'aes-256-gcm';

function getKey(): Buffer {
  return Buffer.from(CREDENTIAL_ENCRYPTION_KEY_HEX, 'hex');
}

/** Encrypts a plaintext secret (mailbox password, message body) for storage. Format: iv:authTag:ciphertext (hex). */
export function encryptSecret(plaintext: string): string {
  const key = getKey();
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

/** Decrypts a value previously produced by encryptSecret. */
export function decryptSecret(stored: string): string {
  const key = getKey();
  const [ivHex, authTagHex, ciphertext] = stored.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(ciphertext, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

/** Body storage uses a "body:" prefix to distinguish from legacy plaintext references. */
export function encryptBody(plaintext: string): string {
  return `body:${encryptSecret(plaintext)}`;
}

export function decryptBody(stored: string): string {
  if (!stored.startsWith('body:')) {
    return stored; // legacy plaintext fallback
  }
  return decryptSecret(stored.slice('body:'.length));
}
