import {
  generateAccessToken,
  verifyToken,
  generateTwoFactorChallengeToken,
  verifyTwoFactorChallengeToken,
} from '../../utils/jwt.util';

describe('jwt.util', () => {
  describe('access tokens', () => {
    it('round-trips a valid access token', () => {
      const token = generateAccessToken({ userId: 'u1', email: 'u1@example.com' });
      const payload = verifyToken(token);

      expect(payload.userId).toBe('u1');
      expect(payload.email).toBe('u1@example.com');
    });

    it('rejects a garbage token', () => {
      expect(() => verifyToken('not-a-real-token')).toThrow();
    });

    it('rejects a 2FA challenge token used as an access token', () => {
      const challengeToken = generateTwoFactorChallengeToken('u1');

      expect(() => verifyToken(challengeToken)).toThrow();
    });
  });

  describe('two-factor challenge tokens', () => {
    it('round-trips a valid challenge token', () => {
      const token = generateTwoFactorChallengeToken('u1');
      const payload = verifyTwoFactorChallengeToken(token);

      expect(payload.userId).toBe('u1');
    });

    it('rejects a normal access token used as a challenge token', () => {
      const accessToken = generateAccessToken({ userId: 'u1', email: 'u1@example.com' });

      expect(() => verifyTwoFactorChallengeToken(accessToken)).toThrow();
    });
  });
});
