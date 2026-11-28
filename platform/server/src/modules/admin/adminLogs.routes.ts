import { Router } from 'express';
import { Op, type WhereOptions } from 'sequelize';
import { z } from 'zod';
import { ACTIONS, ROLES, STATUSES } from '../../db/constants.js';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { AppError } from '../../middleware/errorHandler.js';
import { validateParams, validateQuery } from '../../middleware/validate.js';
import { ActivityLog, Conversation, User } from '../../models/index.js';

export const adminLogsRouter = Router();

// PLAN.md §5: authenticate → authorize(permission) → validate(zod) → controller.
adminLogsRouter.use(authenticate, authorize('logs:read:all'));

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
/** ISO date or date-time. A date-only `to` means the end of that day (UTC), so ranges are inclusive. */
const dateParam = (endOfDay: boolean) =>
  z
    .string()
    .trim()
    .refine((s) => !Number.isNaN(Date.parse(s)), 'Must be an ISO 8601 date or date-time')
    .transform((s) => {
      const d = new Date(s);
      if (endOfDay && DATE_ONLY.test(s)) d.setUTCHours(23, 59, 59, 999);
      return d;
    });

export const listLogsQuery = z
  .object({
    role: z.enum(ROLES).optional(),
    userId: z.string().uuid().optional(),
    action: z.enum(ACTIONS).optional(),
    status: z.enum(STATUSES).optional(),
    from: dateParam(false).optional(),
    to: dateParam(true).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, { message: '`from` must be before `to`', path: ['from'] });

const idParams = z.object({ id: z.string().uuid('Log id must be a UUID') });

const USER_ATTRIBUTES = ['id', 'name', 'email'];

adminLogsRouter.get('/', validateQuery(listLogsQuery), async (_req, res) => {
  const q = res.locals.query as z.infer<typeof listLogsQuery>;

  const where: WhereOptions = {};
  if (q.role) Object.assign(where, { userRole: q.role });
  if (q.userId) Object.assign(where, { userId: q.userId });
  if (q.action) Object.assign(where, { action: q.action });
  if (q.status) Object.assign(where, { status: q.status });
  if (q.from || q.to) {
    Object.assign(where, {
      createdAt: { ...(q.from && { [Op.gte]: q.from }), ...(q.to && { [Op.lte]: q.to }) },
    });
  }

  const { rows, count } = await ActivityLog.findAndCountAll({
    where,
    // The list stays light; GET /admin/logs/:id returns the payloads.
    attributes: { exclude: ['requestPayload', 'responsePayload'] },
    include: [{ model: User, as: 'user', attributes: USER_ATTRIBUTES }],
    order: [
      ['createdAt', 'DESC'],
      ['id', 'DESC'],
    ],
    limit: q.limit,
    offset: (q.page - 1) * q.limit,
  });

  res.json({
    data: rows,
    pagination: { page: q.page, limit: q.limit, total: count, totalPages: Math.ceil(count / q.limit) },
  });
});

adminLogsRouter.get('/:id', validateParams(idParams), async (_req, res) => {
  const { id } = res.locals.params as z.infer<typeof idParams>;
  const log = await ActivityLog.findByPk(id, {
    include: [
      { model: User, as: 'user', attributes: USER_ATTRIBUTES },
      { model: Conversation, as: 'conversation', attributes: ['id', 'title'] },
    ],
  });
  if (!log) throw new AppError(404, 'NOT_FOUND', 'Activity log not found');
  res.json({ data: log });
});
