import { refreshTokenRepository } from '../repositories/refreshToken.repository';
import { generateRefreshTokenValue, hashRefreshToken } from '../utils/refreshToken.util';
import { UnauthorizedError } from '../utils/errors.util';
import { env } from '../config/env';

class RefreshTokenService {
  private expiresAt(): Date {
    return new Date(Date.now() + env.REFRESH_TOKEN_EXPIRES_IN_DAYS * 24 * 60 * 60 * 1000);
  }

  /** Issues a new refresh token for a user and persists its hash. */
  async issue(userId: string, userAgent?: string): Promise<string> {
    const rawToken = generateRefreshTokenValue();

    await refreshTokenRepository.create({
      userId,
      tokenHash: hashRefreshToken(rawToken),
      expiresAt: this.expiresAt(),
      userAgent,
    });

    return rawToken;
  }

  /**
   * Validates a raw refresh token and rotates it: the old one is revoked and
   * a new one is issued. Rotation means a stolen-then-replayed token is
   * detectable — reuse of an already-rotated token fails since it's revoked.
   */
  async rotate(rawToken: string, userAgent?: string): Promise<{ userId: string; rawToken: string }> {
    const existing = await refreshTokenRepository.findByHash(hashRefreshToken(rawToken));

    if (!existing || existing.revokedAt || existing.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    await refreshTokenRepository.revoke(existing.id);
    const newRawToken = await this.issue(existing.userId, userAgent);

    return { userId: existing.userId, rawToken: newRawToken };
  }

  /** Revokes a refresh token (logout). Unknown tokens are a no-op so logout is idempotent. */
  async revoke(rawToken: string): Promise<void> {
    const existing = await refreshTokenRepository.findByHash(hashRefreshToken(rawToken));
    if (existing) {
      await refreshTokenRepository.revoke(existing.id);
    }
  }

  /** Revokes every refresh token for a user — "sign out all devices". */
  async revokeAllForUser(userId: string): Promise<void> {
    await refreshTokenRepository.revokeAllForUser(userId);
  }
}

export const refreshTokenService = new RefreshTokenService();
