import { Request, Response, NextFunction } from 'express';
import { requireAdmin } from '../../middleware/requireAdmin.middleware';
import { userRepository } from '../../repositories/user.repository';
import { ForbiddenError, UnauthorizedError } from '../../utils/errors.util';
import { testUser, testAdminUser } from '../setup';

jest.mock('../../repositories/user.repository', () => ({
  userRepository: {
    findById: jest.fn(),
  },
}));

describe('requireAdmin', () => {
  const next = jest.fn() as unknown as NextFunction;

  beforeEach(() => jest.clearAllMocks());

  it('calls next with UnauthorizedError if req.user is missing', async () => {
    const req = {} as Request;

    await requireAdmin(req, {} as Response, next);

    expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
  });

  it('calls next with ForbiddenError for a non-admin user', async () => {
    (userRepository.findById as jest.Mock).mockResolvedValue(testUser);
    const req = { user: { userId: testUser.id, email: testUser.email } } as unknown as Request;

    await requireAdmin(req, {} as Response, next);

    expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError));
  });

  it('calls next() with no error for an admin user', async () => {
    (userRepository.findById as jest.Mock).mockResolvedValue(testAdminUser);
    const req = {
      user: { userId: testAdminUser.id, email: testAdminUser.email },
    } as unknown as Request;

    await requireAdmin(req, {} as Response, next);

    expect(next).toHaveBeenCalledWith();
  });
});
