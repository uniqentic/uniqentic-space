import { lookup } from 'dns/promises';
import { isIPv4, isIPv6 } from 'net';

/** Throws if `host` resolves to a private, loopback, link-local, or metadata address. */
export async function assertPublicHost(host: string): Promise<void> {
  const lower = host.trim().toLowerCase();
  if (lower === 'localhost' || lower.endsWith('.localhost') || lower.endsWith('.local')) {
    throw new Error(`Refusing to connect to internal host: ${host}`);
  }

  let addresses: string[];
  if (isIPv4(lower) || isIPv6(lower)) {
    addresses = [lower];
  } else {
    const results = await lookup(host, { all: true });
    addresses = results.map((r) => r.address);
  }

  for (const address of addresses) {
    if (isBlockedAddress(address)) {
      throw new Error(`Refusing to connect to internal/reserved address: ${address}`);
    }
  }
}

function isBlockedAddress(address: string): boolean {
  if (isIPv4(address)) {
    const octets = address.split('.').map(Number);
    const [a, b] = octets;
    if (a === 127) return true;
    if (a === 10) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true;
    if (a === 0) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (isIPv6(address)) {
    const normalized = address.toLowerCase();
    if (normalized === '::1') return true;
    if (normalized.startsWith('fe80:')) return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (normalized.startsWith('::ffff:')) {
      return isBlockedAddress(normalized.replace('::ffff:', ''));
    }
    return false;
  }
  return true;
}
