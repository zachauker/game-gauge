import { Request, Response, NextFunction } from 'express';
import { userRepository } from '../repositories/user.repository';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.util';

/** Must run after `authenticate` — restricts a route to users with role === 'admin'. */
export const requireAdmin = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      throw new UnauthorizedError('No token provided');
    }

    const user = await userRepository.findById(req.user.userId);
    if (!user || user.role !== 'admin') {
      throw new ForbiddenError('Admin access required');
    }

    next();
  } catch (error) {
    next(error);
  }
};
