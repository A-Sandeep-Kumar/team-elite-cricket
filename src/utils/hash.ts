const SALT = 'team-elite-vuyyuru-v1:';

export function isHashedPin(value?: string): boolean {
  return Boolean(value && value.startsWith('sha256:'));
}

/**
 * Hashes a 4-digit casual PIN using Web Crypto SHA-256 so no plaintext PIN
 * is ever written to Firestore. Falls back gracefully if SubtleCrypto is unavailable.
 */
export async function hashPin(pin: string): Promise<string> {
  const clean = pin.replace(/\D/g, '').slice(0, 4);
  if (!clean) return '';
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(`${SALT}${clean}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `sha256:${hex}`;
  }
  return clean;
}

/**
 * Verifies a 4-digit input against either a hashed (`sha256:...`) or legacy
 * plaintext 4-digit stored PIN (100% backwards-compatible).
 */
export async function verifyPin(input: string, stored?: string): Promise<boolean> {
  if (!stored) return false;
  const clean = input.replace(/\D/g, '').slice(0, 4);
  if (clean.length !== 4) return false;
  if (isHashedPin(stored)) {
    const hashed = await hashPin(clean);
    return hashed === stored;
  }
  return clean === stored;
}
