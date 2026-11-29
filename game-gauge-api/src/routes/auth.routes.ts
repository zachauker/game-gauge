import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth.middleware';
import {
  loginRateLimiter,
  registerRateLimiter,
  twoFactorRateLimiter,
  refreshRateLimiter,
} from '../middleware/rateLimit.middleware';

const router = Router();

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user
 * @access  Public
 */
router.post('/register', registerRateLimiter, authController.register.bind(authController));

/**
 * @route   POST /api/auth/login
 * @desc    Login user. If the account has 2FA enabled, returns
 *          { twoFactorRequired: true, challengeToken } instead of tokens.
 * @access  Public
 */
router.post('/login', loginRateLimiter, authController.login.bind(authController));

/**
 * @route   POST /api/auth/2fa/login
 * @desc    Second step of login for 2FA-enabled accounts — exchanges a
 *          challenge token + TOTP/backup code for a real token pair.
 * @access  Public
 */
router.post(
  '/2fa/login',
  twoFactorRateLimiter,
  authController.verifyTwoFactorLogin.bind(authController)
);

/**
 * @route   POST /api/auth/refresh
 * @desc    Exchange a refresh token for a new access token (rotates the refresh token)
 * @access  Public (requires a valid refresh token in the body)
 */
router.post('/refresh', refreshRateLimiter, authController.refresh.bind(authController));

/**
 * @route   POST /api/auth/logout
 * @desc    Revoke a refresh token
 * @access  Public (requires a valid refresh token in the body)
 */
router.post('/logout', authController.logout.bind(authController));

/**
 * @route   GET /api/auth/me
 * @desc    Get current authenticated user
 * @access  Private
 */
router.get('/me', authenticate, authController.getCurrentUser.bind(authController));

/**
 * @route   POST /api/auth/change-password
 * @desc    Change user password
 * @access  Private
 */
router.patch('/change-password', authenticate, authController.changePassword.bind(authController));

/**
 * @route   POST /api/auth/2fa/setup
 * @desc    Start 2FA setup — returns a QR code to scan with an authenticator app
 * @access  Private
 */
router.post('/2fa/setup', authenticate, authController.setupTwoFactor.bind(authController));

/**
 * @route   POST /api/auth/2fa/verify
 * @desc    Confirm setup with a code — enables 2FA and returns one-time backup codes
 * @access  Private
 */
router.post(
  '/2fa/verify',
  authenticate,
  twoFactorRateLimiter,
  authController.verifyTwoFactorSetup.bind(authController)
);

/**
 * @route   POST /api/auth/2fa/disable
 * @desc    Disable 2FA (requires current password)
 * @access  Private
 */
router.post('/2fa/disable', authenticate, authController.disableTwoFactor.bind(authController));

export default router;
