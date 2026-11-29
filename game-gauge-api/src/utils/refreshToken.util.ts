import { randomBytes, createHash } from 'crypto';

/**
 * Refresh tokens are opaque random strings, not JWTs — unlike the access
 * token, they must be revocable, which means the server needs a DB row to
 * look up. Only the SHA-256 hash is ever persisted, so a database leak alone
 * doesn't hand out usable tokens.
 */
export const generateRefreshTokenValue = (): string => randomBytes(48).toString('hex');

export const hashRefreshToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');
