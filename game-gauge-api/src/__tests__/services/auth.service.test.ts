import { AuthService } from '../../services/auth.service';
import { ConflictError, UnauthorizedError, BadRequestError } from '../../utils/errors.util';
import { testUser, testSteamOnlyUser, testUserWith2FA } from '../setup';
import { userRepository } from '../../repositories/user.repository';

jest.mock('../../utils/password.util', () => ({
  hashPassword: jest.fn(),
  comparePassword: jest.fn(),
}));

jest.mock('../../utils/jwt.util', () => ({
  generateAccessToken: jest.fn(),
  generateTwoFactorChallengeToken: jest.fn(),
  verifyTwoFactorChallengeToken: jest.fn(),
}));

jest.mock('../../services/refreshToken.service', () => ({
  refreshTokenService: {
    issue: jest.fn(),
    rotate: jest.fn(),
    revoke: jest.fn(),
  },
}));

jest.mock('../../services/twoFactor.service', () => ({
  twoFactorService: {
    verifyLoginCode: jest.fn(),
  },
}));

// Mock the repository instead of prisma directly
jest.mock('../../repositories/user.repository', () => ({
  userRepository: {
    findByEmail: jest.fn(),
    findByUsername: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    excludePassword: jest.fn((user) => {
      const { password, ...rest } = user;
      return rest;
    }),
  },
}));

jest.mock('bcrypt');

import { hashPassword, comparePassword } from '../../utils/password.util';
import {
  generateAccessToken,
  generateTwoFactorChallengeToken,
  verifyTwoFactorChallengeToken,
} from '../../utils/jwt.util';
import { refreshTokenService } from '../../services/refreshToken.service';
import { twoFactorService } from '../../services/twoFactor.service';

describe('AuthService', () => {
  let authService: AuthService;

  beforeEach(() => {
    authService = new AuthService();
    jest.clearAllMocks();
  });

  describe('register', () => {
    const registerData = {
      email: 'newuser@example.com',
      username: 'newuser',
      password: 'Password123',
      firstName: 'New',
      lastName: 'User',
    };

    it('should successfully register a new user', async () => {
      const newUser = {
        ...testUser,
        email: registerData.email,
        username: registerData.username,
        firstName: registerData.firstName,
        lastName: registerData.lastName,
      };

      (userRepository.findByEmail as jest.Mock).mockResolvedValue(null);
      (userRepository.findByUsername as jest.Mock).mockResolvedValue(null);
      (hashPassword as jest.Mock).mockResolvedValue('hashedPassword123');
      (userRepository.create as jest.Mock).mockResolvedValue(newUser);
      (generateAccessToken as jest.Mock).mockReturnValue('mock-access-token');
      (refreshTokenService.issue as jest.Mock).mockResolvedValue('mock-refresh-token');

      const result = await authService.register(registerData);

      expect(userRepository.findByEmail).toHaveBeenCalledWith(registerData.email);
      expect(userRepository.findByUsername).toHaveBeenCalledWith(registerData.username);
      expect(hashPassword).toHaveBeenCalledWith(registerData.password);
      expect(userRepository.create).toHaveBeenCalledWith({
        ...registerData,
        password: 'hashedPassword123',
      });
      expect(generateAccessToken).toHaveBeenCalledWith({
        userId: newUser.id,
        email: newUser.email,
      });
      expect(refreshTokenService.issue).toHaveBeenCalledWith(newUser.id, undefined);
      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('accessToken', 'mock-access-token');
      expect(result).toHaveProperty('refreshToken', 'mock-refresh-token');
      expect(result.user).not.toHaveProperty('password');
    });

    it('should throw ConflictError if email already exists', async () => {
      (userRepository.findByEmail as jest.Mock).mockResolvedValue(testUser);

      await expect(authService.register(registerData)).rejects.toThrow(ConflictError);
      await expect(authService.register(registerData)).rejects.toThrow('Email already registered');
    });

    it('should throw ConflictError if username already exists', async () => {
      (userRepository.findByEmail as jest.Mock).mockResolvedValue(null);
      (userRepository.findByUsername as jest.Mock).mockResolvedValue(testUser);

      await expect(authService.register(registerData)).rejects.toThrow(ConflictError);
      await expect(authService.register(registerData)).rejects.toThrow('Username already taken');
    });
  });

  describe('login', () => {
    const loginData = {
      email: testUser.email,
      password: 'Password123',
    };

    it('should successfully login with valid credentials', async () => {
      (userRepository.findByEmail as jest.Mock).mockResolvedValue(testUser);
      (comparePassword as jest.Mock).mockResolvedValue(true);
      (generateAccessToken as jest.Mock).mockReturnValue('mock-access-token');
      (refreshTokenService.issue as jest.Mock).mockResolvedValue('mock-refresh-token');

      const result = await authService.login(loginData);

      expect(userRepository.findByEmail).toHaveBeenCalledWith(loginData.email);
      expect(comparePassword).toHaveBeenCalledWith(loginData.password, testUser.password);
      expect(generateAccessToken).toHaveBeenCalledWith({
        userId: testUser.id,
        email: testUser.email,
      });
      expect(result).toHaveProperty('twoFactorRequired', false);
      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('accessToken', 'mock-access-token');
      expect(result).toHaveProperty('refreshToken', 'mock-refresh-token');
      expect((result as { user?: object }).user).not.toHaveProperty('password');
    });

    it('returns a challenge token instead of real tokens when 2FA is enabled', async () => {
      (userRepository.findByEmail as jest.Mock).mockResolvedValue(testUserWith2FA);
      (comparePassword as jest.Mock).mockResolvedValue(true);
      (generateTwoFactorChallengeToken as jest.Mock).mockReturnValue('mock-challenge-token');

      const result = await authService.login({ email: testUserWith2FA.email!, password: 'x' });

      expect(result).toEqual({
        twoFactorRequired: true,
        challengeToken: 'mock-challenge-token',
      });
      expect(generateAccessToken).not.toHaveBeenCalled();
      expect(refreshTokenService.issue).not.toHaveBeenCalled();
    });

    it('should throw UnauthorizedError if user not found', async () => {
      (userRepository.findByEmail as jest.Mock).mockResolvedValue(null);

      await expect(authService.login(loginData)).rejects.toThrow(UnauthorizedError);
      await expect(authService.login(loginData)).rejects.toThrow('Invalid credentials');
    });

    it('should throw UnauthorizedError if password is invalid', async () => {
      (userRepository.findByEmail as jest.Mock).mockResolvedValue(testUser);
      (comparePassword as jest.Mock).mockResolvedValue(false);

      await expect(authService.login(loginData)).rejects.toThrow(UnauthorizedError);
      await expect(authService.login(loginData)).rejects.toThrow('Invalid credentials');
    });

    it('should throw UnauthorizedError for Steam-only user attempting email/password login', async () => {
      // A user created via Steam has no password
      (userRepository.findByEmail as jest.Mock).mockResolvedValue(testSteamOnlyUser);

      await expect(
        authService.login({ email: 'steam@example.com', password: 'anything' })
      ).rejects.toThrow(UnauthorizedError);
      await expect(
        authService.login({ email: 'steam@example.com', password: 'anything' })
      ).rejects.toThrow('Steam sign-in');
    });

    it('should not call comparePassword for Steam-only users', async () => {
      (userRepository.findByEmail as jest.Mock).mockResolvedValue(testSteamOnlyUser);

      try {
        await authService.login({ email: 'steam@example.com', password: 'anything' });
      } catch {
        // expected to throw
      }

      expect(comparePassword).not.toHaveBeenCalled();
    });
  });

  describe('getProfile', () => {
    it('should return user profile without password', async () => {
      (userRepository.findById as jest.Mock).mockResolvedValue(testUser);

      const result = await authService.getCurrentUser(testUser.id);

      expect(userRepository.findById).toHaveBeenCalledWith(testUser.id);
      expect(result).toBeDefined();
      expect(result).not.toHaveProperty('password');
    });

    it('should throw UnauthorizedError if user not found', async () => {
      (userRepository.findById as jest.Mock).mockResolvedValue(null);

      await expect(authService.getCurrentUser('invalid-id')).rejects.toThrow(UnauthorizedError);
    });
  });

  describe('changePassword', () => {
    const mockUser = { ...testUser, password: 'hashed-current-password' };
    const currentPassword = 'CurrentPass123!';
    const newPassword = 'NewPass123!';

    it('should successfully change password with valid credentials', async () => {
      (userRepository.findById as jest.Mock).mockResolvedValue(mockUser);
      (comparePassword as jest.Mock).mockResolvedValue(true); // current password is correct
      (hashPassword as jest.Mock).mockResolvedValue('hashed-new-password');
      (userRepository.update as jest.Mock).mockResolvedValue({
        ...mockUser,
        password: 'hashed-new-password',
      });

      const result = await authService.changePassword(mockUser.id, currentPassword, newPassword);

      expect(result).toEqual({ message: 'Password changed successfully' });
      expect(userRepository.findById).toHaveBeenCalledWith(mockUser.id);
      expect(comparePassword).toHaveBeenCalledWith(currentPassword, mockUser.password);
      expect(hashPassword).toHaveBeenCalledWith(newPassword);
      expect(userRepository.update).toHaveBeenCalledWith(mockUser.id, {
        password: 'hashed-new-password',
      });
    });

    it('should throw UnauthorizedError if user not found', async () => {
      (userRepository.findById as jest.Mock).mockResolvedValue(null);

      await expect(
        authService.changePassword(mockUser.id, currentPassword, newPassword)
      ).rejects.toThrow(UnauthorizedError);

      expect(comparePassword).not.toHaveBeenCalled();
      expect(hashPassword).not.toHaveBeenCalled();
      expect(userRepository.update).not.toHaveBeenCalled();
    });

    it('should throw UnauthorizedError if current password is incorrect', async () => {
      (userRepository.findById as jest.Mock).mockResolvedValue(mockUser);
      (comparePassword as jest.Mock).mockResolvedValue(false);

      await expect(
        authService.changePassword(mockUser.id, 'WrongPassword123!', newPassword)
      ).rejects.toThrow(UnauthorizedError);

      expect(hashPassword).not.toHaveBeenCalled();
      expect(userRepository.update).not.toHaveBeenCalled();
    });

    it('should throw BadRequestError if new password is same as current', async () => {
      (userRepository.findById as jest.Mock).mockResolvedValue(mockUser);
      (comparePassword as jest.Mock)
        .mockResolvedValueOnce(true) // current password is correct
        .mockResolvedValueOnce(true); // new password matches current

      await expect(
        authService.changePassword(mockUser.id, currentPassword, currentPassword)
      ).rejects.toThrow(BadRequestError);

      expect(hashPassword).not.toHaveBeenCalled();
      expect(userRepository.update).not.toHaveBeenCalled();
    });

    it('should handle repository update errors', async () => {
      (userRepository.findById as jest.Mock).mockResolvedValue(mockUser);
      (comparePassword as jest.Mock).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
      (hashPassword as jest.Mock).mockResolvedValue('hashed-new-password');
      (userRepository.update as jest.Mock).mockRejectedValue(new Error('Database error'));

      await expect(
        authService.changePassword(mockUser.id, currentPassword, newPassword)
      ).rejects.toThrow('Database error');
    });

    it('should return Steam fields for a linked user', async () => {
      (userRepository.findById as jest.Mock).mockResolvedValue(testSteamOnlyUser);

      const result = await authService.getCurrentUser(testSteamOnlyUser.id);

      expect(result).toHaveProperty('steamId', testSteamOnlyUser.steamId);
      expect(result).toHaveProperty('steamUsername', testSteamOnlyUser.steamUsername);
    });
  });

  describe('verifyTwoFactorLogin', () => {
    it('throws UnauthorizedError for an invalid challenge token', async () => {
      (verifyTwoFactorChallengeToken as jest.Mock).mockImplementation(() => {
        throw new Error('bad token');
      });

      await expect(authService.verifyTwoFactorLogin('bad', '123456')).rejects.toThrow(
        UnauthorizedError
      );
    });

    it('throws UnauthorizedError for an invalid code', async () => {
      (verifyTwoFactorChallengeToken as jest.Mock).mockReturnValue({ userId: testUserWith2FA.id });
      (userRepository.findById as jest.Mock).mockResolvedValue(testUserWith2FA);
      (twoFactorService.verifyLoginCode as jest.Mock).mockResolvedValue({
        valid: false,
        consumedBackupCode: false,
      });

      await expect(
        authService.verifyTwoFactorLogin('challenge', '000000')
      ).rejects.toThrow(UnauthorizedError);
    });

    it('issues a token pair for a valid code', async () => {
      (verifyTwoFactorChallengeToken as jest.Mock).mockReturnValue({ userId: testUserWith2FA.id });
      (userRepository.findById as jest.Mock).mockResolvedValue(testUserWith2FA);
      (twoFactorService.verifyLoginCode as jest.Mock).mockResolvedValue({
        valid: true,
        consumedBackupCode: true,
      });
      (generateAccessToken as jest.Mock).mockReturnValue('mock-access-token');
      (refreshTokenService.issue as jest.Mock).mockResolvedValue('mock-refresh-token');

      const result = await authService.verifyTwoFactorLogin('challenge', '123456');

      expect(result.accessToken).toBe('mock-access-token');
      expect(result.refreshToken).toBe('mock-refresh-token');
      expect(result.consumedBackupCode).toBe(true);
      expect(result.user).not.toHaveProperty('password');
    });
  });

  describe('refresh', () => {
    it('rotates the refresh token and issues a new access token', async () => {
      (refreshTokenService.rotate as jest.Mock).mockResolvedValue({
        userId: testUser.id,
        rawToken: 'new-refresh-token',
      });
      (userRepository.findById as jest.Mock).mockResolvedValue(testUser);
      (generateAccessToken as jest.Mock).mockReturnValue('new-access-token');

      const result = await authService.refresh('old-refresh-token', 'agent');

      expect(refreshTokenService.rotate).toHaveBeenCalledWith('old-refresh-token', 'agent');
      expect(result).toEqual({ accessToken: 'new-access-token', refreshToken: 'new-refresh-token' });
    });
  });

  describe('logout', () => {
    it('revokes the refresh token', async () => {
      (refreshTokenService.revoke as jest.Mock).mockResolvedValue(undefined);

      const result = await authService.logout('some-refresh-token');

      expect(refreshTokenService.revoke).toHaveBeenCalledWith('some-refresh-token');
      expect(result).toEqual({ message: 'Logged out successfully' });
    });
  });
});
