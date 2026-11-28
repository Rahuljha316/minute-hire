import { Router } from 'express';
import { col, fn, Op, type WhereOptions } from 'sequelize';
import { ACTIONS, ROLES, type Action, type Role } from '../../db/constants.js';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { ActivityLog } from '../../models/index.js';

export const adminStatsRouter = Router();

adminStatsRouter.use(authenticate, authorize('logs:read:all'));

type CountRow = { key: string | null; count: string | number };

function zeroed<K extends string>(keys: readonly K[]): Record<K, number> {
  return Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
}

const COLUMN = { action: 'action', userRole: 'user_role' } as const;

async function countBy(attribute: keyof typeof COLUMN, where: WhereOptions = {}) {
  const column = COLUMN[attribute];
  const rows = (await ActivityLog.findAll({
    where,
    attributes: [[col(column), 'key'], [fn('COUNT', col('id')), 'count']],
    group: [col(column)],
    raw: true,
  })) as unknown as CountRow[];
  return rows.map((r) => ({ key: r.key, count: Number(r.count) }));
}

/** Start of the current day in UTC (the server and the database both store UTC). */
export function startOfUtcDay(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

// GET /api/v1/admin/stats
adminStatsRouter.get('/', async (_req, res) => {
  const since = startOfUtcDay();
  const todayWhere = { createdAt: { [Op.gte]: since } };

  const [byActionRows, byRoleRows, todayRows, latencyRow, activeUsersToday] = await Promise.all([
    countBy('action'),
    countBy('userRole'),
    countBy('action', todayWhere),
    ActivityLog.findOne({
      where: { action: 'AI_INTERACTION', latencyMs: { [Op.ne]: null } },
      attributes: [[fn('AVG', col('latency_ms')), 'avg']],
      raw: true,
    }) as unknown as Promise<{ avg: string | number | null } | null>,
    ActivityLog.count({ where: { ...todayWhere, userId: { [Op.ne]: null } }, distinct: true, col: 'user_id' }),
  ]);

  const byAction = zeroed(ACTIONS);
  for (const r of byActionRows) if (r.key) byAction[r.key as Action] = r.count;

  const byRole = { ...zeroed(ROLES), UNKNOWN: 0 } as Record<Role | 'UNKNOWN', number>;
  for (const r of byRoleRows) byRole[(r.key as Role | null) ?? 'UNKNOWN'] += r.count;

  const todayByAction = zeroed(ACTIONS);
  for (const r of todayRows) if (r.key) todayByAction[r.key as Action] = r.count;

  const total = Object.values(byAction).reduce((a, b) => a + b, 0);
  const aiSuccess = byAction.AI_INTERACTION;
  const aiFailure = byAction.AI_ERROR;
  const aiTotal = aiSuccess + aiFailure;
  const avg = latencyRow?.avg;

  res.json({
    data: {
      totals: { all: total, byAction, byRole },
      ai: {
        total: aiTotal,
        success: aiSuccess,
        failure: aiFailure,
        successRate: aiTotal === 0 ? null : Math.round((aiSuccess / aiTotal) * 1000) / 1000,
        averageLatencyMs: avg === null || avg === undefined ? null : Math.round(Number(avg)),
      },
      today: {
        since: since.toISOString(),
        all: Object.values(todayByAction).reduce((a, b) => a + b, 0),
        byAction: todayByAction,
        aiInteractions: todayByAction.AI_INTERACTION,
        aiErrors: todayByAction.AI_ERROR,
        logins: todayByAction.LOGIN,
        activeUsers: activeUsersToday,
      },
      generatedAt: new Date().toISOString(),
    },
  });
});
