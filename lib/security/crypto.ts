import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function deriveEncryptionKey(secret: string): Buffer {
  const material = (process.env.MFA_ENCRYPTION_KEY || secret).trim();
  return crypto.createHash('sha256').update(`mfa-key:${material}`).digest();
}

function decryptWithMaterial(payload: string, material: string): string {
  const parts = payload.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted payload format.');
  }
  const [ivB64, tagB64, ctB64] = parts;
  const key = crypto.createHash('sha256').update(`mfa-key:${material.trim()}`).digest();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(ctB64, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function encryptSensitiveString(plaintext: string, secret: string): string {
  const key = deriveEncryptionKey(secret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;
}

export function decryptSensitiveString(payload: string, secret: string): string {
  const material = (process.env.MFA_ENCRYPTION_KEY || secret).trim();
  return decryptWithMaterial(payload, material);
}

/**
 * Attempts decryption using active MFA encryption material first, then configured
 * rotation fallbacks (MFA_ENCRYPTION_KEY_PREVIOUS, JWT_SECRET_PREVIOUS, or JWT_SECRET if MFA_ENCRYPTION_KEY was added later).
 * Returns rotatedPayload encrypted under the current active key whenever a fallback key matched.
 */
export function decryptSensitiveStringWithKeyRotation(
  payload: string,
  activeJwtSecret: string
): { plaintext: string; rotatedPayload?: string } {
  const primaryMaterial = (process.env.MFA_ENCRYPTION_KEY || activeJwtSecret).trim();
  try {
    return { plaintext: decryptWithMaterial(payload, primaryMaterial) };
  } catch {
    // Try previous keys cleanly without failing if key rotation was recently performed
  }

  const fallbackRaw = [
    process.env.MFA_ENCRYPTION_KEY ? activeJwtSecret : '',
    ...(process.env.MFA_ENCRYPTION_KEY_PREVIOUS || '').split(','),
    ...(process.env.JWT_SECRET_PREVIOUS || '').split(','),
  ]
    .map((s) => s.trim())
    .filter((s) => s.length >= 16 && s !== primaryMaterial);

  for (const candidate of fallbackRaw) {
    try {
      const plaintext = decryptWithMaterial(payload, candidate);
      return {
        plaintext,
        rotatedPayload: encryptSensitiveString(plaintext, activeJwtSecret),
      };
    } catch {
      // Continue trying remaining fallback candidates
    }
  }

  throw new Error('MFA_SECRET_DECRYPT_MISMATCH');
}

export function generateBase32Secret(byteLength = 20): string {
  const bytes = crypto.randomBytes(byteLength);
  let bits = 0;
  let value = 0;
  let output = '';

  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function decodeBase32(base32: string): Buffer {
  const clean = base32.toUpperCase().replace(/=+$/g, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];

  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/**
 * Computes an RFC 6238 6-digit TOTP code for a given Base32 secret and Unix timestamp (ms).
 */
export function generateTotpCode(secretBase32: string, timestampMs = Date.now(), stepSeconds = 30): string {
  const counter = Math.floor(timestampMs / 1000 / stepSeconds);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));

  const key = decodeBase32(secretBase32);
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  return String(binary % 1_000_000).padStart(6, '0');
}

/**
 * Verifies an RFC 6238 TOTP code allowing +/- 1 time step (30s drift tolerance).
 */
export function verifyTotpCode(secretBase32: string, candidateCode: string, timestampMs = Date.now()): boolean {
  const cleanCode = String(candidateCode || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode)) return false;

  for (const offsetSteps of [-1, 0, 1]) {
    const expected = generateTotpCode(secretBase32, timestampMs + offsetSteps * 30_000);
    const a = Buffer.from(cleanCode, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return true;
    }
  }
  return false;
}

export function buildTotpOtpAuthUri(accountLabel: string, secretBase32: string, issuer = 'Pragathi Learnspaces'): string {
  const encodedIssuer = encodeURIComponent(issuer);
  const encodedLabel = encodeURIComponent(`${issuer}:${accountLabel}`);
  return `otpauth://totp/${encodedLabel}?secret=${secretBase32}&issuer=${encodedIssuer}&algorithm=SHA1&digits=6&period=30`;
}

export function generateRecoveryCodes(count = 8): { plainCodes: string[]; hashedCodes: string[] } {
  const plainCodes: string[] = [];
  const hashedCodes: string[] = [];
  for (let i = 0; i < count; i++) {
    const raw = `${crypto.randomBytes(3).toString('hex').toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    plainCodes.push(raw);
    hashedCodes.push(bcrypt.hashSync(raw, 10));
  }
  return { plainCodes, hashedCodes };
}

export function verifyAndConsumeRecoveryCode(
  candidateCode: string,
  hashedCodes: string[]
): { matched: boolean; remainingHashes: string[] } {
  const clean = String(candidateCode || '').trim().toUpperCase();
  if (!clean || !Array.isArray(hashedCodes)) {
    return { matched: false, remainingHashes: hashedCodes || [] };
  }

  const idx = hashedCodes.findIndex((h) => bcrypt.compareSync(clean, h));
  if (idx === -1) {
    return { matched: false, remainingHashes: hashedCodes };
  }

  const remainingHashes = hashedCodes.filter((_, i) => i !== idx);
  return { matched: true, remainingHashes };
}
