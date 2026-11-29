import { userRepository } from '../../repositories/user.repository';
import { testUser, testUserWith2FA } from '../setup';

describe('UserRepository.excludePassword', () => {
  it('strips the password hash from the returned object', () => {
    const result = userRepository.excludePassword(testUser);

    expect(result).not.toHaveProperty('password');
    expect((result as Record<string, unknown>).password).toBeUndefined();
  });

  it('strips the TOTP secret and backup codes from a 2FA-enabled user', () => {
    const result = userRepository.excludePassword(testUserWith2FA);

    expect(result).not.toHaveProperty('twoFactorSecret');
    expect(result).not.toHaveProperty('twoFactorBackupCodes');
  });

  it('keeps every other field intact', () => {
    const result = userRepository.excludePassword(testUser);

    expect(result).toMatchObject({
      id: testUser.id,
      email: testUser.email,
      username: testUser.username,
    });
  });
});
