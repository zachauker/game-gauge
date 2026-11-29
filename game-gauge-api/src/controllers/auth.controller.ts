import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service';
import { twoFactorService } from '../services/twoFactor.service';
import {
  registerSchema,
  loginSchema,
  changePasswordSchema,
  refreshTokenSchema,
  twoFactorVerifySchema,
  twoFactorLoginSchema,
  twoFactorDisableSchema,
} from '../validators/auth.validator';

export class AuthController {
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const data = registerSchema.parse(req.body);
      const result = await authService.register(data, req.headers['user-agent']);

      res.status(201).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const data = loginSchema.parse(req.body);
      const result = await authService.login(data, req.headers['user-agent']);

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /** Second step of login when the account has 2FA enabled. */
  async verifyTwoFactorLogin(req: Request, res: Response, next: NextFunction) {
    try {
      const { challengeToken, code } = twoFactorLoginSchema.parse(req.body);
      const result = await authService.verifyTwoFactorLogin(
        challengeToken,
        code,
        req.headers['user-agent']
      );

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /** Exchanges a refresh token for a new access token (and a rotated refresh token). */
  async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const { refreshToken } = refreshTokenSchema.parse(req.body);
      const result = await authService.refresh(refreshToken, req.headers['user-agent']);

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async logout(req: Request, res: Response, next: NextFunction) {
    try {
      const { refreshToken } = refreshTokenSchema.parse(req.body);
      const result = await authService.logout(refreshToken);

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async getCurrentUser(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new Error('User not authenticated');
      }

      const user = await authService.getCurrentUser(req.user.userId);

      res.status(200).json({
        success: true,
        data: user,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Change user password
   * POST /api/auth/change-password
   */
  async changePassword(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({
          success: false,
          error: 'Unauthorized',
        });
      }

      const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);

      await authService.changePassword(userId, currentPassword, newPassword);

      res.status(200).json({
        success: true,
        message: 'Password changed successfully',
      });
    } catch (error) {
      return next(error);
    }
  }

  /** Starts 2FA setup — returns a QR code to scan with an authenticator app. */
  async setupTwoFactor(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await twoFactorService.setup(req.user!.userId);

      res.status(200).json({
        success: true,
        data: { qrCodeDataUrl: result.qrCodeDataUrl, otpauthUri: result.otpauthUri },
      });
    } catch (error) {
      next(error);
    }
  }

  /** Confirms setup with a code, enabling 2FA and returning one-time backup codes. */
  async verifyTwoFactorSetup(req: Request, res: Response, next: NextFunction) {
    try {
      const { code } = twoFactorVerifySchema.parse(req.body);
      const result = await twoFactorService.verifyAndEnable(req.user!.userId, code);

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async disableTwoFactor(req: Request, res: Response, next: NextFunction) {
    try {
      const { password } = twoFactorDisableSchema.parse(req.body);
      await twoFactorService.disable(req.user!.userId, password);

      res.status(200).json({
        success: true,
        message: 'Two-factor authentication disabled',
      });
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
