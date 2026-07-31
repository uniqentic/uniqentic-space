/**
 * Centralized required environment variables. Import this module (or its named
 * exports) instead of reading `process.env` directly for security-sensitive
 * values — it fails fast at boot if a secret is missing rather than silently
 * falling back to a hardcoded value that would be visible to anyone reading
 * the source.
 *
 * Relies on `main.ts` (or any other process entrypoint, e.g. prisma/seed.ts)
 * loading `dotenv/config` as its first import so these reads see `.env`.
 */

// Known-insecure values that have appeared as hardcoded fallbacks or example
// placeholders in this codebase at various points — reject them outright so
// a copy-pasted placeholder can never pass for a real secret.
const KNOWN_BAD_VALUES = new Set([
  'dev-secret-change-in-production',
  'dev-secret-change-me',
  'change-me-in-production',
  'dev_jwt_secret_for_testing_only_32chars',
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  'change-me-in-production-32chars',
  'CHANGE_ME_32_character_encryption_key',
  'CHANGE_ME_long_random_secret_min_32_chars',
]);

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required environment variable ${name}. Set it in your .env file — refusing to start with an insecure default.`,
    );
  }
  if (KNOWN_BAD_VALUES.has(value)) {
    throw new Error(
      `${name} is set to a known placeholder/example value. Generate a real secret and update your .env file.`,
    );
  }
  return value;
}

export const JWT_SECRET = requireEnv('JWT_SECRET');

export const CREDENTIAL_ENCRYPTION_KEY_HEX = (() => {
  const value = requireEnv('CREDENTIAL_ENCRYPTION_KEY');
  if (!/^[0-9a-fA-F]{64}$/.test(value)) {
    throw new Error(
      'CREDENTIAL_ENCRYPTION_KEY must be a 64-character hex string (32 bytes) for AES-256-GCM.',
    );
  }
  return value;
})();

export const CORS_ORIGINS = (process.env.CORS_ORIGIN ?? 'http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// ─── Transactional email (OTP delivery) ────────────────────────────────
// This is a system-level mailbox used only for auth emails (signup
// verification, 2FA codes) — distinct from tenant Mailbox rows, and never
// exposed to the frontend or any API response.
export const OTP_SMTP_HOST = requireEnv('OTP_SMTP_HOST');
export const OTP_SMTP_PORT = parseInt(requireEnv('OTP_SMTP_PORT'), 10);
export const OTP_SMTP_USER = requireEnv('OTP_SMTP_USER');
export const OTP_SMTP_PASSWORD = requireEnv('OTP_SMTP_PASSWORD');
export const OTP_FROM_EMAIL = process.env.OTP_FROM_EMAIL ?? OTP_SMTP_USER;
