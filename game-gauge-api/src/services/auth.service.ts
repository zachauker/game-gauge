import { userRepository } from '../repositories/user.repository';
import { hashPassword, comparePassword } from '../utils/password.util';
import {
  generateAccessToken,
  generateTwoFactorChallengeToken,
  verifyTwoFactorChallengeToken,
} from '../utils/jwt.util';
import { refreshTokenService } from './refreshToken.service';
import { twoFactorService } from './twoFactor.service';
import { BadRequestError, ConflictError, UnauthorizedError } from '../utils/errors.util';
import { RegisterInput, LoginInput } from '../validators/auth.validator';
import { provisionDefaultLists } from './list-provisioning.service';
import { User } from '@prisma/client';

export class AuthService {
  private async issueTokenPair(user: User, userAgent?: string) {
    const accessToken = generateAccessToken({ userId: user.id, email: user.email || '' });
    const refreshToken = await refreshTokenService.issue(user.id, userAgent);
    return { accessToken, refreshToken };
  }

  async register(data: RegisterInput, userAgent?: string) {
    // Check if user already exists
    const existingUserByEmail = await userRepository.findByEmail(data.email);
    if (existingUserByEmail) {
      throw new ConflictError('Email already registered');
    }

    const existingUserByUsername = await userRepository.findByUsername(data.username);
    if (existingUserByUsername) {
      throw new ConflictError('Username already taken');
    }

    // Hash password
    const hashedPassword = await hashPassword(data.password);

    // Create user
    const user = await userRepository.create({
      ...data,
      password: hashedPassword,
    });

    // Provision default lists (Wishlist, Currently Playing, Completed)
    await provisionDefaultLists(user.id);

    const tokens = await this.issueTokenPair(user, userAgent);

    return {
      user: userRepository.excludePassword(user),
      ...tokens,
    };
  }

  /**
   * Logs in with email/password. If the account has 2FA enabled, this does
   * NOT issue tokens — it returns a short-lived challenge token that must be
   * exchanged via `verifyTwoFactorLogin` for the real token pair.
   */
  async login(data: LoginInput, userAgent?: string) {
    const user = await userRepository.findByEmail(data.email);
    if (!user) {
      throw new UnauthorizedError('Invalid credentials');
    }

    // Steam-only users can't log in with email/password
    if (!user.password) {
      throw new UnauthorizedError(
        'This account uses Steam sign-in. Please use the "Sign in with Steam" button.'
      );
    }

    const isValidPassword = await comparePassword(data.password, user.password);
    if (!isValidPassword) {
      throw new UnauthorizedError('Invalid credentials');
    }

    if (user.twoFactorEnabled) {
      return {
        twoFactorRequired: true as const,
        challengeToken: generateTwoFactorChallengeToken(user.id),
      };
    }

    const tokens = await this.issueTokenPair(user, userAgent);

    return {
      twoFactorRequired: false as const,
      user: userRepository.excludePassword(user),
      ...tokens,
    };
  }

  /** Exchanges a 2FA challenge token + TOTP/backup code for a real token pair. */
  async verifyTwoFactorLogin(challengeToken: string, code: string, userAgent?: string) {
    let userId: string;
    try {
      userId = verifyTwoFactorChallengeToken(challengeToken).userId;
    } catch {
      throw new UnauthorizedError('Invalid or expired challenge token');
    }

    const user = await userRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    const { valid, consumedBackupCode } = await twoFactorService.verifyLoginCode(user, code);
    if (!valid) {
      throw new UnauthorizedError('Invalid verification code');
    }

    const tokens = await this.issueTokenPair(user, userAgent);

    return {
      user: userRepository.excludePassword(user),
      consumedBackupCode,
      ...tokens,
    };
  }

  /** Exchanges a valid refresh token for a new access token, rotating the refresh token. */
  async refresh(rawRefreshToken: string, userAgent?: string) {
    const { userId, rawToken: refreshToken } = await refreshTokenService.rotate(
      rawRefreshToken,
      userAgent
    );

    const user = await userRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    const accessToken = generateAccessToken({ userId: user.id, email: user.email || '' });

    return { accessToken, refreshToken };
  }

  /** Revokes a refresh token (logout on this device). Idempotent. */
  async logout(rawRefreshToken: string) {
    await refreshTokenService.revoke(rawRefreshToken);
    return { message: 'Logged out successfully' };
  }

  async getCurrentUser(userId: string) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    return userRepository.excludePassword(user);
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    if (!user.password) {
      throw new UnauthorizedError(
        'This account uses Steam sign-in. Please use the "Sign in with Steam" button.'
      );
    }

    const isValidPassword = await comparePassword(currentPassword, user.password);
    if (!isValidPassword) {
      throw new UnauthorizedError('Current password is incorrect');
    }

    if (currentPassword === newPassword) {
      throw new BadRequestError('New password must be different from current password');
    }

    const hashedPassword = await hashPassword(newPassword);
    await userRepository.update(userId, { password: hashedPassword });

    return { message: 'Password changed successfully' };
  }
}

export const authService = new AuthService();
