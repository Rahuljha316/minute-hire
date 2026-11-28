import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { authenticate } from '../../middleware/authenticate.js';
import { AppError } from '../../middleware/errorHandler.js';
import { validateBody } from '../../middleware/validate.js';
import { User } from '../../models/index.js';
import { permissionsFor } from '../../rbac/permissions.js';
import { activityLogService } from '../activity/activityLog.service.js';
import { ACCESS_TOKEN_TTL, signAccessToken } from './jwt.js';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(200),
});

// 10 attempts per IP per 15 minutes (relaxed under test so the suite can log in repeatedly).
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === 'test' ? 1000 : 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, _res, next) =>
    next(new AppError(429, 'RATE_LIMITED', 'Too many login attempts, please try again later')),
});

// Compared against when the email is unknown, so both failure paths cost one bcrypt check.
const DUMMY_HASH = bcrypt.hashSync('minutehire-timing-equaliser', 10);
const INVALID_CREDENTIALS = 'Invalid email or password';

authRouter.post('/login', loginLimiter, validateBody(loginSchema), async (req, res) => {
  const { email, password } = req.body as z.infer<typeof loginSchema>;

  const user = await User.scope('withPassword').findOne({ where: { email } });
  const passwordOk = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !passwordOk || !user.isActive) {
    await activityLogService.record(req, {
      action: 'LOGIN_FAILED',
      status: 'FAILURE',
      statusCode: 401,
      userId: user?.id ?? null,
      userRole: user?.role ?? null,
      requestPayload: req.body, // the service redacts the password
      responsePayload: { error: 'INVALID_CREDENTIALS' },
    });
    throw new AppError(401, 'INVALID_CREDENTIALS', INVALID_CREDENTIALS);
  }

  user.lastLoginAt = new Date();
  await user.save({ fields: ['lastLoginAt'] });
  await activityLogService.record(req, {
    action: 'LOGIN',
    status: 'SUCCESS',
    statusCode: 200,
    userId: user.id,
    userRole: user.role,
    requestPayload: req.body, // the service redacts the password
    responsePayload: { userId: user.id, role: user.role }, // never the token
  });

  res.json({
    accessToken: signAccessToken({ sub: user.id, role: user.role }),
    tokenType: 'Bearer',
    expiresIn: ACCESS_TOKEN_TTL,
    user: user.toJSON(),
  });
});

authRouter.get('/me', authenticate, (req, res) => {
  const user = req.user!;
  res.json({ user: user.toJSON(), permissions: permissionsFor(user.role) });
});

/**
 * Stateless logout: records LOGOUT and returns 200. The client deletes its token; the token
 * itself stays valid until it expires (no blacklist, PLAN.md §5).
 */
authRouter.post('/logout', authenticate, async (req, res) => {
  const user = req.user!;
  await activityLogService.record(req, {
    action: 'LOGOUT',
    status: 'SUCCESS',
    statusCode: 200,
    userId: user.id,
    userRole: user.role,
  });
  res.json({ message: 'Logged out. Delete the access token on the client; it remains valid until it expires.' });
});
