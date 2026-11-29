import { randomBytes } from 'crypto';
import { authenticator } from 'otplib';
import * as QRCode from 'qrcode';
import { User } from '@prisma/client';
import { userRepository } from '../repositories/user.repository';
import { hashPassword, comparePassword } from '../utils/password.util';
import { BadRequestError, NotFoundError, UnauthorizedError } from '../utils/errors.util';

const ISSUER = 'Game Gauge';
const BACKUP_CODE_COUNT = 8;
const BACKUP_CODE_CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I

class TwoFactorService {
  /**
   * Starts 2FA setup: generates a TOTP secret, persists it (unconfirmed —
   * twoFactorEnabled stays false until verifyAndEnable succeeds), and
   * returns a QR code the user scans with an authenticator app.
   */
  async setup(userId: string) {
    const user = await userRepository.findById(userId);
    if (!user) throw new NotFoundError('User not found');

    if (!user.password) {
      throw new BadRequestError(
        'Two-factor authentication requires a password on your account. Steam-only accounts rely on Steam\'s own sign-in security.'
      );
    }

    const secret = authenticator.generateSecret();
    const otpauthUri = authenticator.keyuri(user.email || user.username, ISSUER, secret);
    const qrCodeDataUrl = await QRCode.toDataURL(otpauthUri);

    await userRepository.update(userId, { twoFactorSecret: secret });

    return { secret, otpauthUri, qrCodeDataUrl };
  }

  /** Confirms setup with a TOTP code, enabling 2FA and issuing one-time backup codes. */
  async verifyAndEnable(userId: string, code: string) {
    const user = await userRepository.findById(userId);
    if (!user) throw new NotFoundError('User not found');

    if (!user.twoFactorSecret) {
      throw new BadRequestError('Start two-factor setup before verifying a code');
    }

    const isValid = authenticator.verify({ token: code, secret: user.twoFactorSecret });
    if (!isValid) {
      throw new UnauthorizedError('Invalid verification code');
    }

    const backupCodes = this.generateBackupCodes();
    const hashedBackupCodes = await Promise.all(backupCodes.map((c) => hashPassword(c)));

    await userRepository.update(userId, {
      twoFactorEnabled: true,
      twoFactorBackupCodes: hashedBackupCodes,
    });

    return { backupCodes };
  }

  /**
   * Disables 2FA and clears the secret and any remaining backup codes.
   * Requires the account password to guard against a hijacked session
   * silently turning 2FA off.
   */
  async disable(userId: string, password: string) {
    const user = await userRepository.findById(userId);
    if (!user) throw new NotFoundError('User not found');

    if (!user.password || !(await comparePassword(password, user.password))) {
      throw new UnauthorizedError('Incorrect password');
    }

    await userRepository.update(userId, {
      twoFactorEnabled: false,
      twoFactorSecret: null,
      twoFactorBackupCodes: [],
    });
  }

  /**
   * Verifies a login-time code against either the TOTP secret or a backup
   * code. A matched backup code is consumed (removed) so it can't be reused.
   */
  async verifyLoginCode(
    user: User,
    code: string
  ): Promise<{ valid: boolean; consumedBackupCode: boolean }> {
    if (user.twoFactorSecret) {
      const isValid = authenticator.verify({ token: code, secret: user.twoFactorSecret });
      if (isValid) {
        return { valid: true, consumedBackupCode: false };
      }
    }

    for (const hashedCode of user.twoFactorBackupCodes) {
      if (await comparePassword(code, hashedCode)) {
        const remaining = user.twoFactorBackupCodes.filter((c) => c !== hashedCode);
        await userRepository.update(user.id, { twoFactorBackupCodes: remaining });
        return { valid: true, consumedBackupCode: true };
      }
    }

    return { valid: false, consumedBackupCode: false };
  }

  private generateBackupCodes(): string[] {
    return Array.from({ length: BACKUP_CODE_COUNT }, () => {
      const part = () =>
        Array.from(randomBytes(4))
          .map((b) => BACKUP_CODE_CHARSET[b % BACKUP_CODE_CHARSET.length])
          .join('');
      return `${part()}-${part()}`;
    });
  }
}

export const twoFactorService = new TwoFactorService();
