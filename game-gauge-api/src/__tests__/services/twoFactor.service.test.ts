import { authenticator } from 'otplib';
import bcrypt from 'bcrypt';
import { twoFactorService } from '../../services/twoFactor.service';
import { userRepository } from '../../repositories/user.repository';
import { BadRequestError, UnauthorizedError, NotFoundError } from '../../utils/errors.util';
import { testUser, testUserWith2FA, testSteamOnlyUser } from '../setup';

jest.mock('../../repositories/user.repository', () => ({
  userRepository: {
    findById: jest.fn(),
    update: jest.fn(),
  },
}));

describe('TwoFactorService', () => {
  describe('setup', () => {
    it('throws BadRequestError for a Steam-only user (no password)', async () => {
      (userRepository.findById as jest.Mock).mockResolvedValue(testSteamOnlyUser);

      await expect(twoFactorService.setup(testSteamOnlyUser.id)).rejects.toThrow(BadRequestError);
    });

    it('throws NotFoundError if the user does not exist', async () => {
      (userRepository.findById as jest.Mock).mockResolvedValue(null);

      await expect(twoFactorService.setup('missing-id')).rejects.toThrow(NotFoundError);
    });

    it('generates and persists a secret, returning a QR code and otpauth URI', async () => {
      (userRepository.findById as jest.Mock).mockResolvedValue(testUser);
      (userRepository.update as jest.Mock).mockResolvedValue(testUser);

      const result = await twoFactorService.setup(testUser.id);

      expect(result.secret).toBeTruthy();
      expect(result.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
      expect(result.otpauthUri).toContain('otpauth://totp/');
      expect(userRepository.update).toHaveBeenCalledWith(testUser.id, {
        twoFactorSecret: result.secret,
      });
    });
  });

  describe('verifyAndEnable', () => {
    it('throws BadRequestError if setup was never started', async () => {
      (userRepository.findById as jest.Mock).mockResolvedValue({
        ...testUser,
        twoFactorSecret: null,
      });

      await expect(twoFactorService.verifyAndEnable(testUser.id, '123456')).rejects.toThrow(
        BadRequestError
      );
    });

    it('throws UnauthorizedError for an invalid code', async () => {
      (userRepository.findById as jest.Mock).mockResolvedValue({
        ...testUser,
        twoFactorSecret: 'TYMOW3EJRGJHXL7DQAIH6XBM2CIDFPXO',
      });

      await expect(twoFactorService.verifyAndEnable(testUser.id, '000000')).rejects.toThrow(
        UnauthorizedError
      );
    });

    it('enables 2FA and returns one-time backup codes for a valid code', async () => {
      const secret = 'TYMOW3EJRGJHXL7DQAIH6XBM2CIDFPXO';
      const validToken = authenticator.generate(secret);

      (userRepository.findById as jest.Mock).mockResolvedValue({
        ...testUser,
        twoFactorSecret: secret,
      });
      (userRepository.update as jest.Mock).mockResolvedValue(testUser);

      const result = await twoFactorService.verifyAndEnable(testUser.id, validToken);

      expect(result.backupCodes).toHaveLength(8);
      result.backupCodes.forEach((code) => expect(code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/));

      const updateCall = (userRepository.update as jest.Mock).mock.calls[0];
      expect(updateCall[0]).toBe(testUser.id);
      expect(updateCall[1].twoFactorEnabled).toBe(true);
      expect(updateCall[1].twoFactorBackupCodes).toHaveLength(8);
      // Persisted codes must be hashed, not the plaintext codes returned to the user
      expect(updateCall[1].twoFactorBackupCodes).not.toEqual(result.backupCodes);
    });
  });

  describe('disable', () => {
    const plainPassword = 'CorrectPassword123!';

    it('throws UnauthorizedError for an incorrect password', async () => {
      const hashed = await bcrypt.hash(plainPassword, 10);
      (userRepository.findById as jest.Mock).mockResolvedValue({ ...testUser, password: hashed });

      await expect(twoFactorService.disable(testUser.id, 'wrong-password')).rejects.toThrow(
        UnauthorizedError
      );
      expect(userRepository.update).not.toHaveBeenCalled();
    });

    it('clears 2FA fields given the correct password', async () => {
      const hashed = await bcrypt.hash(plainPassword, 10);
      (userRepository.findById as jest.Mock).mockResolvedValue({ ...testUser, password: hashed });
      (userRepository.update as jest.Mock).mockResolvedValue(testUser);

      await twoFactorService.disable(testUser.id, plainPassword);

      expect(userRepository.update).toHaveBeenCalledWith(testUser.id, {
        twoFactorEnabled: false,
        twoFactorSecret: null,
        twoFactorBackupCodes: [],
      });
    });
  });

  describe('verifyLoginCode', () => {
    it('accepts a valid TOTP code', async () => {
      const secret = testUserWith2FA.twoFactorSecret!;
      const validToken = authenticator.generate(secret);

      const result = await twoFactorService.verifyLoginCode(testUserWith2FA, validToken);

      expect(result.valid).toBe(true);
      expect(result.consumedBackupCode).toBe(false);
    });

    it('rejects an invalid code that is not a valid backup code either', async () => {
      const result = await twoFactorService.verifyLoginCode(testUserWith2FA, '000000');

      expect(result.valid).toBe(false);
    });

    it('accepts and consumes a valid backup code', async () => {
      const plainCode = 'ABCD-1234';
      const hashed = await bcrypt.hash(plainCode, 10);
      const user = { ...testUserWith2FA, twoFactorBackupCodes: [hashed, 'otherHash'] };
      (userRepository.update as jest.Mock).mockResolvedValue(user);

      const result = await twoFactorService.verifyLoginCode(user, plainCode);

      expect(result.valid).toBe(true);
      expect(result.consumedBackupCode).toBe(true);
      // The used backup code must be removed so it can't be replayed
      const updateCall = (userRepository.update as jest.Mock).mock.calls[0];
      expect(updateCall[1].twoFactorBackupCodes).toEqual(['otherHash']);
    });
  });
});
