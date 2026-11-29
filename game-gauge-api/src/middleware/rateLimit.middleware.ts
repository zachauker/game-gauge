import rateLimit from 'express-rate-limit';

/**
 * Guards login/2FA-validation against brute force and credential stuffing.
 * Keyed by IP; counts both successful and failed attempts toward the limit.
 */
export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { message: 'Too many login attempts. Please try again later.', code: 'RATE_LIMITED' },
  },
});

/** Guards account creation against automated sign-up abuse. */
export const registerRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { message: 'Too many accounts created from this IP. Please try again later.', code: 'RATE_LIMITED' },
  },
});

/**
 * Guards TOTP code submission (setup verification and login challenge) —
 * a 6-digit code has only 10^6 possibilities, so this must be tight.
 */
export const twoFactorRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { message: 'Too many verification attempts. Please try again later.', code: 'RATE_LIMITED' },
  },
});

/** Guards refresh-token redemption against token-guessing / replay storms. */
export const refreshRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { message: 'Too many requests. Please try again later.', code: 'RATE_LIMITED' },
  },
});
