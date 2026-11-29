import { refreshTokenService } from '../../services/refreshToken.service';
import { refreshTokenRepository } from '../../repositories/refreshToken.repository';
import { hashRefreshToken } from '../../utils/refreshToken.util';
import { UnauthorizedError } from '../../utils/errors.util';
import { testUser } from '../setup';

jest.mock('../../repositories/refreshToken.repository', () => ({
  refreshTokenRepository: {
    create: jest.fn(),
    findByHash: jest.fn(),
    revoke: jest.fn(),
    revokeAllForUser: jest.fn(),
  },
}));

describe('RefreshTokenService', () => {
  describe('issue', () => {
    it('stores only the hash of the raw token and returns the raw token to the caller', async () => {
      (refreshTokenRepository.create as jest.Mock).mockResolvedValue({ id: 'rt-1' });

      const rawToken = await refreshTokenService.issue(testUser.id, 'test-agent');

      expect(typeof rawToken).toBe('string');
      expect(rawToken.length).toBeGreaterThan(32);

      const createCall = (refreshTokenRepository.create as jest.Mock).mock.calls[0][0];
      expect(createCall.userId).toBe(testUser.id);
      expect(createCall.userAgent).toBe('test-agent');
      expect(createCall.tokenHash).toBe(hashRefreshToken(rawToken));
      expect(createCall.expiresAt.getTime()).toBeGreaterThan(Date.now());
    });
  });

  describe('rotate', () => {
    it('throws UnauthorizedError when the token does not exist', async () => {
      (refreshTokenRepository.findByHash as jest.Mock).mockResolvedValue(null);

      await expect(refreshTokenService.rotate('bogus-token')).rejects.toThrow(UnauthorizedError);
    });

    it('throws UnauthorizedError and does not reuse a revoked token', async () => {
      (refreshTokenRepository.findByHash as jest.Mock).mockResolvedValue({
        id: 'rt-1',
        userId: testUser.id,
        expiresAt: new Date(Date.now() + 1000 * 60),
        revokedAt: new Date(),
      });

      await expect(refreshTokenService.rotate('some-token')).rejects.toThrow(UnauthorizedError);
    });

    it('throws UnauthorizedError when the token has expired', async () => {
      (refreshTokenRepository.findByHash as jest.Mock).mockResolvedValue({
        id: 'rt-1',
        userId: testUser.id,
        expiresAt: new Date(Date.now() - 1000),
        revokedAt: null,
      });

      await expect(refreshTokenService.rotate('expired-token')).rejects.toThrow(UnauthorizedError);
    });

    it('revokes the old token and issues a new one for a valid token', async () => {
      (refreshTokenRepository.findByHash as jest.Mock).mockResolvedValue({
        id: 'rt-1',
        userId: testUser.id,
        expiresAt: new Date(Date.now() + 1000 * 60),
        revokedAt: null,
      });
      (refreshTokenRepository.revoke as jest.Mock).mockResolvedValue({});
      (refreshTokenRepository.create as jest.Mock).mockResolvedValue({ id: 'rt-2' });

      const result = await refreshTokenService.rotate('valid-token', 'test-agent');

      expect(refreshTokenRepository.revoke).toHaveBeenCalledWith('rt-1');
      expect(result.userId).toBe(testUser.id);
      expect(typeof result.rawToken).toBe('string');
    });
  });

  describe('revoke', () => {
    it('does nothing when the token is unknown (idempotent logout)', async () => {
      (refreshTokenRepository.findByHash as jest.Mock).mockResolvedValue(null);

      await expect(refreshTokenService.revoke('bogus-token')).resolves.toBeUndefined();
      expect(refreshTokenRepository.revoke).not.toHaveBeenCalled();
    });

    it('revokes a known token', async () => {
      (refreshTokenRepository.findByHash as jest.Mock).mockResolvedValue({ id: 'rt-1' });
      (refreshTokenRepository.revoke as jest.Mock).mockResolvedValue({});

      await refreshTokenService.revoke('known-token');

      expect(refreshTokenRepository.revoke).toHaveBeenCalledWith('rt-1');
    });
  });
});
