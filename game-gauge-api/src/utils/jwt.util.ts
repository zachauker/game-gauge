import { sign, verify, SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { logger } from './logger.util';

export interface JwtPayload {
  userId: string;
  email: string; // May be empty string for Steam-only users
  purpose?: string;
}

const accessTokenOptions = { expiresIn: env.JWT_EXPIRES_IN } as SignOptions;
const TWO_FACTOR_CHALLENGE_PURPOSE = 'login_2fa_challenge';
const twoFactorChallengeOptions = { expiresIn: '5m' } as SignOptions;

/** Short-lived access token, sent on every request via the Authorization header. */
export const generateAccessToken = (payload: Omit<JwtPayload, 'purpose'>): string => {
  return sign(payload, env.JWT_SECRET, accessTokenOptions);
};

/**
 * Verifies a normal access token. Deliberately rejects anything carrying a
 * `purpose` marker (e.g. a 2FA challenge token) — those are single-purpose
 * and must never be usable as a stand-in for a real access token.
 */
export const verifyToken = (token: string): JwtPayload => {
  try {
    const payload = verify(token, env.JWT_SECRET) as JwtPayload;
    if (payload.purpose) {
      throw new Error('Not an access token');
    }
    return payload;
  } catch (error) {
    logger.error(error);
    throw new Error('Invalid token');
  }
};

/**
 * Issued after a correct password when the account has 2FA enabled. Proves
 * "you got the password right" without granting any API access — the holder
 * still has to supply a valid TOTP/backup code to exchange it for real tokens.
 */
export const generateTwoFactorChallengeToken = (userId: string): string => {
  return sign({ userId, purpose: TWO_FACTOR_CHALLENGE_PURPOSE }, env.JWT_SECRET, twoFactorChallengeOptions);
};

export const verifyTwoFactorChallengeToken = (token: string): { userId: string } => {
  let payload: JwtPayload;
  try {
    payload = verify(token, env.JWT_SECRET) as JwtPayload;
  } catch (error) {
    logger.error(error);
    throw new Error('Invalid or expired challenge token');
  }

  if (payload.purpose !== TWO_FACTOR_CHALLENGE_PURPOSE) {
    throw new Error('Invalid or expired challenge token');
  }

  return { userId: payload.userId };
};
