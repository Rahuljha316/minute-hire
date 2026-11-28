import type { RequestHandler } from 'express';
import { User } from '../models/index.js';
import { verifyAccessToken } from '../modules/auth/jwt.js';
import { AppError } from './errorHandler.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

const unauthorized = () => new AppError(401, 'UNAUTHORIZED', 'Authentication required');

/**
 * Requires `Authorization: Bearer <JWT>`. Loads the user so a deactivated or deleted account
 * is rejected even while its token has not expired yet.
 */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const header = req.get('authorization') ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return next(unauthorized());

  let userId: string;
  try {
    userId = verifyAccessToken(token).sub;
  } catch {
    return next(new AppError(401, 'UNAUTHORIZED', 'Invalid or expired token'));
  }

  const user = await User.findByPk(userId);
  if (!user || !user.isActive) return next(unauthorized());

  req.user = user;
  next();
};
