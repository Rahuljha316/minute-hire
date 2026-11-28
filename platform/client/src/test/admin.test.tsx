import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ActivityLog } from '../api/types';
import { errorBody, meRoute, mockFetch, type Reply } from './mocks';
import { renderApp } from './renderApp';

const stats = {
  totals: {
    all: 57,
    byAction: { LOGIN: 20, LOGIN_FAILED: 3, LOGOUT: 10, AI_INTERACTION: 18, AI_ERROR: 2, ACCESS_DENIED: 4 },
    byRole: { ADMIN: 12, TEACHER: 20, STUDENT: 23, UNKNOWN: 2 },
  },
  ai: { total: 20, success: 18, failure: 2, successRate: 0.9, averageLatencyMs: 1840 },
  today: { since: '2026-11-29T00:00:00.000Z', all: 9, byAction: {}, aiInteractions: 4, aiErrors: 1, logins: 3, activeUsers: 2 },
  generatedAt: '2026-11-29T10:00:00.000Z',
};

const LOG_ID = '22222222-2222-4222-8222-222222222222';
function makeLog(i: number, extra: Partial<ActivityLog> = {}): ActivityLog {
  return {
    id: i === 0 ? LOG_ID : `log-${i}`,
    userId: 'student-id',
    userRole: 'STUDENT',
    action: 'AI_INTERACTION',
    conversationId: 'c1',
    status: 'SUCCESS',
    statusCode: 201,
    latencyMs: 1500 + i,
    model: 'gemini-3.8-flash',
    tokensUsed: 120,
    ipAddress: '127.0.0.1',
    userAgent: 'Chrome',
    createdAt: '2026-11-29T09:00:00.000Z',
    user: { id: 'student-id', name: `Sam Student ${i}`, email: 'student@minutehire.dev' },
    ...extra,
  };
}

const page = (logs: ActivityLog[], p = 1, total = logs.length): Reply => [
  200,
  { data: logs, pagination: { page: p, limit: 20, total, totalPages: Math.ceil(total / 20) } },
];

const detail = {
  ...makeLog(0),
  requestPayload: { conversationId: 'c1', text: 'What is photosynthesis?', inputMode: 'VOICE' },
  responsePayload: { reply: 'Plants make food from light.', attempts: 1 },
  conversation: { id: 'c1', title: 'Photosynthesis basics' },
};

function adminRoutes(logsHandler: any = page([makeLog(0), makeLog(1, { action: 'LOGIN', status: 'SUCCESS', statusCode: 200, latencyMs: null, model: null })])) {
  return {
    'GET /api/v1/auth/me': meRoute('ADMIN'),
    'GET /api/v1/admin/stats': [200, { data: stats }] as Reply,
    'GET /api/v1/admin/logs': logsHandler,
    [`GET /api/v1/admin/logs/${LOG_ID}`]: [200, { data: detail }] as Reply,
  };
}

async function openAdmin() {
  const utils = renderApp('/admin', { token: 't' });
  await screen.findByRole('heading', { name: 'Admin dashboard' });
  return utils;
}

const logCalls = (calls: { path: string; url: URL }[]) => calls.filter((c) => c.path === '/api/v1/admin/logs');

describe('admin dashboard', () => {
  it('shows stat cards and the logs table', async () => {
    mockFetch(adminRoutes());
    await openAdmin();
    const cards = await screen.findByTestId('stat-cards');
    expect(within(cards).getByText('57')).toBeInTheDocument();
    expect(within(cards).getByText('1.8 s')).toBeInTheDocument();
    expect(within(cards).getByText(/18 succeeded · 2 failed · 90% success/)).toBeInTheDocument();
    const rows = await screen.findAllByTestId('log-row');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('Sam Student 0')).toBeInTheDocument();
    expect(within(rows[0]).getByText('AI interaction')).toBeInTheDocument();
    expect(within(rows[0]).getByText('AI replied (gemini-3.8-flash)')).toBeInTheDocument();
    expect(within(rows[0]).getByText('1.5 s')).toBeInTheDocument();
    expect(screen.getByText('Showing 1–2 of 2')).toBeInTheDocument();
  });

  it('sends role, action, status and date filters and resets to page 1', async () => {
    const { calls } = mockFetch(adminRoutes(page(Array.from({ length: 20 }, (_, i) => makeLog(i)), 1, 45)));
    const { user } = await openAdmin();
    await screen.findAllByTestId('log-row');

    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(logCalls(calls).at(-1)!.url.searchParams.get('page')).toBe('2'));

    await user.selectOptions(screen.getByLabelText('Role'), 'TEACHER');
    await waitFor(() => expect(logCalls(calls).at(-1)!.url.searchParams.get('role')).toBe('TEACHER'));
    expect(logCalls(calls).at(-1)!.url.searchParams.get('page')).toBe('1');

    await user.selectOptions(screen.getByLabelText('Action'), 'AI_ERROR');
    await user.selectOptions(screen.getByLabelText('Status'), 'FAILURE');
    await user.type(screen.getByLabelText('From (UTC)'), '2026-11-01');
    await user.type(screen.getByLabelText('To (UTC)'), '2026-11-30');

    await waitFor(() => {
      const q = logCalls(calls).at(-1)!.url.searchParams;
      expect(q.get('role')).toBe('TEACHER');
      expect(q.get('action')).toBe('AI_ERROR');
      expect(q.get('status')).toBe('FAILURE');
      expect(q.get('from')).toBe('2026-11-01');
      expect(q.get('to')).toBe('2026-11-30');
      expect(q.get('limit')).toBe('20');
    });

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => {
      const q = logCalls(calls).at(-1)!.url.searchParams;
      expect(q.get('role')).toBeNull();
      expect(q.get('action')).toBeNull();
    });
  });

  it('rejects a start date after the end date without calling the API', async () => {
    const { calls } = mockFetch(adminRoutes());
    const { user } = await openAdmin();
    await screen.findAllByTestId('log-row');
    await user.type(screen.getByLabelText('To (UTC)'), '2026-11-01');
    const before = logCalls(calls).length;
    await user.type(screen.getByLabelText('From (UTC)'), '2026-11-30');
    expect(await screen.findByText('The start date must be on or before the end date.')).toBeInTheDocument();
    expect(logCalls(calls).filter((c) => c.url.searchParams.get('from') === '2026-11-30')).toHaveLength(0);
    expect(logCalls(calls).length).toBeGreaterThanOrEqual(before);
  });

  it('paginates with Previous/Next and disables them at the ends', async () => {
    const { calls } = mockFetch(
      adminRoutes(({ url }: { url: URL }) => {
        const p = Number(url.searchParams.get('page'));
        return page(Array.from({ length: p === 3 ? 5 : 20 }, (_, i) => makeLog(i + (p - 1) * 20)), p, 45);
      }),
    );
    const { user } = await openAdmin();
    await screen.findByText('Showing 1–20 of 45');
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Showing 21–40 of 45');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Showing 41–45 of 45');
    expect(screen.getByText('Page 3 of 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Previous' }));
    await screen.findByText('Showing 21–40 of 45');
    expect(logCalls(calls).map((c) => c.url.searchParams.get('page'))).toEqual(['1', '2', '3', '2']);
  });

  it('opens a drawer with the full log and closes it with Escape', async () => {
    mockFetch(adminRoutes());
    const { user } = await openAdmin();
    const rows = await screen.findAllByTestId('log-row');
    await user.click(rows[0]);

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('Photosynthesis basics')).toBeInTheDocument();
    expect(within(dialog).getByText('gemini-3.8-flash')).toBeInTheDocument();
    expect(within(dialog).getByText('120')).toBeInTheDocument();
    expect(within(dialog).getByText('127.0.0.1')).toBeInTheDocument();
    expect(within(dialog).getByText('Chrome')).toBeInTheDocument();
    expect(within(dialog).getByText(/"text": "What is photosynthesis\?"/)).toBeInTheDocument();
    expect(within(dialog).getByText(/"reply": "Plants make food from light."/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Close' })).toHaveFocus();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('opens the drawer from the keyboard', async () => {
    mockFetch(adminRoutes());
    const { user } = await openAdmin();
    const rows = await screen.findAllByTestId('log-row');
    rows[0].focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('shows the empty state', async () => {
    mockFetch(adminRoutes(page([], 1, 0)));
    await openAdmin();
    expect(await screen.findByText('No activity yet.')).toBeInTheDocument();
    expect(screen.getByText('No results')).toBeInTheDocument();
  });

  it('shows an error state and recovers with Refresh', async () => {
    const { calls } = mockFetch(adminRoutes([[500, errorBody('INTERNAL_ERROR')], page([makeLog(0)])]));
    const { user } = await openAdmin();
    expect(await screen.findByText('Something went wrong on the server. Please try again.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findAllByTestId('log-row')).toHaveLength(1);
    expect(calls.filter((c) => c.path === '/api/v1/admin/stats')).toHaveLength(2);
  });
});
