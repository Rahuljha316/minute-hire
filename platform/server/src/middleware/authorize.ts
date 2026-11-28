import type { RequestHandler } from 'express';
import { activityLogService } from '../modules/activity/activityLog.service.js';
import { hasPermission, type Permission } from '../rbac/permissions.js';
import { AppError } from './errorHandler.js';

/**
 * Use after authenticate. Requires every listed permission (checked against the §5 map,
 * never by role name). On failure: writes an ACCESS_DENIED log and responds 403.
 */
export const authorize =
  (...required: Permission[]): RequestHandler =>
  async (req, _res, next) => {
    const user = req.user;
    if (!user) return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));

    const missing = required.filter((p) => !hasPermission(user.role, p));
    if (missing.length === 0) return next();

    await activityLogService.record(req, {
      action: 'ACCESS_DENIED',
      status: 'FAILURE',
      statusCode: 403,
      userId: user.id,
      userRole: user.role,
      requestPayload: {
        method: req.method,
        path: req.originalUrl,
        requiredPermissions: required,
        missingPermission: missing[0],
        missingPermissions: missing,
      },
      responsePayload: { error: 'FORBIDDEN' },
    });
    next(new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action', { missingPermission: missing[0] }));
  };
