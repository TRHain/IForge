import { pbkdf2Sync, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

// Password hashing via Node's built-in scrypt (no native bcrypt dependency
// to compile). Parameters follow OWASP's current scrypt guidance.
const KEY_LEN = 64;
const SCRYPT_PARAMS = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 } as const;

export function hashPassword(password: string): { hash: string; salt: string } {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, KEY_LEN, SCRYPT_PARAMS).toString('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actual = scryptSync(password, salt, KEY_LEN, SCRYPT_PARAMS);
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

export function verifyToolsPassword(password: string, salt: string, expectedHash: string): boolean {
  if (!salt || !/^[a-f0-9]{64}$/i.test(expectedHash)) return false;
  const actual = pbkdf2Sync(password, salt, 240_000, 32, 'sha256');
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
