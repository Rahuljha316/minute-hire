import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { api, ApiError } from '../api/client';
import { ACTIONS, ROLES, STATUSES, type Action, type ActivityLog, type LogStatus, type Paged, type Role } from '../api/types';
import { AppShell } from '../components/AppShell';
import { RefreshIcon } from '../components/Icons';
import { ACTION_LABEL, formatDateTime, formatLatency, ROLE_LABEL, summarize } from './admin/format';
import { LogDrawer } from './admin/LogDrawer';
import { StatusBadge } from './admin/StatusBadge';

export interface AdminStats {
  totals: { all: number; byAction: Record<Action, number>; byRole: Record<Role | 'UNKNOWN', number> };
  ai: { total: number; success: number; failure: number; successRate: number | null; averageLatencyMs: number | null };
  today: { since: string; all: number; byAction: Record<Action, number>; aiInteractions: number; aiErrors: number; logins: number; activeUsers: number };
  generatedAt: string;
}

interface Filters {
  role: Role | '';
  action: Action | '';
  status: LogStatus | '';
  from: string;
  to: string;
}

const EMPTY_FILTERS: Filters = { role: '', action: '', status: '', from: '', to: '' };
export const PAGE_SIZE = 20;

function StatCard({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight text-ink">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </div>
  );
}

function StatCards({ stats, error }: { stats: AdminStats | null; error: string | null }) {
  if (error) {
    return (
      <p role="alert" className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger">
        Statistics unavailable: {error}
      </p>
    );
  }
  if (!stats) {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[104px] rounded-xl border border-line bg-surface motion-safe:animate-pulse" />
        ))}
      </div>
    );
  }
  const rate = stats.ai.successRate === null ? '—' : `${Math.round(stats.ai.successRate * 100)}%`;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="stat-cards">
      <StatCard
        label="Total events"
        value={stats.totals.all.toLocaleString()}
        sub={`Teacher ${stats.totals.byRole.TEACHER} · Student ${stats.totals.byRole.STUDENT} · Admin ${stats.totals.byRole.ADMIN}`}
      />
      <StatCard
        label="AI requests"
        value={stats.ai.total.toLocaleString()}
        sub={`${stats.ai.success} succeeded · ${stats.ai.failure} failed · ${rate} success`}
      />
      <StatCard label="Avg AI latency" value={formatLatency(stats.ai.averageLatencyMs)} sub="Successful AI replies" />
      <StatCard
        label="Today (UTC)"
        value={stats.today.all.toLocaleString()}
        sub={`${stats.today.aiInteractions} AI · ${stats.today.aiErrors} errors · ${stats.today.logins} logins · ${stats.today.activeUsers} users`}
      />
    </div>
  );
}

function Select<T extends string>({
  id,
  label,
  value,
  options,
  format,
  onChange,
}: {
  id: string;
  label: string;
  value: T | '';
  options: readonly T[];
  format: (v: T) => string;
  onChange: (v: T | '') => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-muted">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T | '')} className="field h-10">
        <option value="">All</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {format(o)}
          </option>
        ))}
      </select>
    </div>
  );
}

export function AdminPage() {
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [logs, setLogs] = useState<Paged<ActivityLog> | null>(null);
  const [logsState, setLogsState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [logsError, setLogsError] = useState<string | null>(null);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const rangeInvalid = Boolean(filters.from && filters.to && filters.from > filters.to);

  useEffect(() => {
    let cancelled = false;
    setStatsError(null);
    api<{ data: AdminStats }>('/admin/stats')
      .then((res) => !cancelled && setStats(res.data))
      .catch((err) => !cancelled && setStatsError(err instanceof ApiError ? err.message : 'Please try again.'));
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (rangeInvalid) return;
    let cancelled = false;
    setLogsState('loading');
    api<Paged<ActivityLog>>('/admin/logs', { query: { ...filters, page, limit: PAGE_SIZE } })
      .then((res) => {
        if (cancelled) return;
        setLogs(res);
        setLogsState('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setLogsError(err instanceof ApiError ? err.message : 'Could not load the logs.');
        setLogsState('error');
      });
    return () => {
      cancelled = true;
    };
  }, [filters, page, reloadKey, rangeInvalid]);

  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  const refresh = () => setReloadKey((k) => k + 1);
  const closeDrawer = useCallback(() => setSelectedId(null), []);

  const pagination = logs?.pagination;
  const totalPages = Math.max(pagination?.totalPages ?? 1, 1);
  const firstRow = pagination && pagination.total > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0;
  const lastRow = pagination ? Math.min(pagination.page * pagination.limit, pagination.total) : 0;
  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">Admin dashboard</h1>
            <p className="mt-0.5 text-sm text-muted">Every login, AI interaction and denied request, newest first.</p>
          </div>
          <button type="button" onClick={refresh} className="btn-secondary h-10 px-4 text-sm">
            <RefreshIcon width={16} height={16} /> Refresh
          </button>
        </div>

        <StatCards stats={stats} error={statsError} />

        <section className="rounded-xl border border-line bg-surface" aria-labelledby="logs-heading">
          <div className="border-b border-line p-4">
            <h2 id="logs-heading" className="text-base font-semibold">
              Activity logs
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <Select id="filter-role" label="Role" value={filters.role} options={ROLES} format={(r) => ROLE_LABEL[r]} onChange={(v) => setFilter('role', v)} />
              <Select id="filter-action" label="Action" value={filters.action} options={ACTIONS} format={(a) => ACTION_LABEL[a]} onChange={(v) => setFilter('action', v)} />
              <Select
                id="filter-status"
                label="Status"
                value={filters.status}
                options={STATUSES}
                format={(s) => (s === 'SUCCESS' ? 'Success' : 'Failure')}
                onChange={(v) => setFilter('status', v)}
              />
              <div>
                <label htmlFor="filter-from" className="mb-1 block text-xs font-medium text-muted">
                  From (UTC)
                </label>
                <input id="filter-from" type="date" value={filters.from} onChange={(e) => setFilter('from', e.target.value)} className="field h-10" />
              </div>
              <div>
                <label htmlFor="filter-to" className="mb-1 block text-xs font-medium text-muted">
                  To (UTC)
                </label>
                <input id="filter-to" type="date" value={filters.to} onChange={(e) => setFilter('to', e.target.value)} className="field h-10" />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  className="btn-secondary h-10 w-full px-3 text-sm"
                  disabled={!hasFilters}
                  onClick={() => {
                    setFilters(EMPTY_FILTERS);
                    setPage(1);
                  }}
                >
                  Clear filters
                </button>
              </div>
            </div>
            {rangeInvalid && (
              <p role="alert" className="mt-2 text-sm text-danger">
                The start date must be on or before the end date.
              </p>
            )}
          </div>

          {/* The table scrolls inside its own container on narrow screens. */}
          <div className="overflow-x-auto" data-testid="logs-scroll">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="bg-canvas text-xs tracking-wide text-muted uppercase">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">Time</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">User</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Role</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Action</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Summary</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">Latency</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-line ${logsState === 'loading' && logs ? 'opacity-60' : ''}`}>
                {logsState === 'loading' && !logs && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-muted" role="status">
                      Loading logs…
                    </td>
                  </tr>
                )}
                {logsState === 'error' && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center">
                      <p role="alert" className="text-danger">
                        {logsError}
                      </p>
                      <button type="button" onClick={refresh} className="btn-secondary mt-3 h-9 px-4 text-sm">
                        Try again
                      </button>
                    </td>
                  </tr>
                )}
                {logsState !== 'error' && logs && logs.data.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-muted">
                      {hasFilters ? 'No logs match these filters.' : 'No activity yet.'}
                    </td>
                  </tr>
                )}
                {logsState !== 'error' &&
                  logs?.data.map((log) => (
                    <tr
                      key={log.id}
                      data-testid="log-row"
                      tabIndex={0}
                      onClick={() => setSelectedId(log.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedId(log.id);
                        }
                      }}
                      aria-label={`${ACTION_LABEL[log.action]} by ${log.user?.name ?? 'unknown user'}, open details`}
                      className="cursor-pointer transition-colors hover:bg-canvas focus-visible:bg-brand-soft"
                    >
                      <td className="px-4 py-2.5 whitespace-nowrap text-muted">{formatDateTime(log.createdAt)}</td>
                      <td className="max-w-[220px] px-4 py-2.5">
                        <span className="block truncate font-medium">{log.user?.name ?? 'Unknown'}</span>
                        <span className="block truncate text-xs text-muted">{log.user?.email ?? '—'}</span>
                      </td>
                      <td className="px-4 py-2.5">{log.userRole ? ROLE_LABEL[log.userRole] : '—'}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap">{ACTION_LABEL[log.action]}</td>
                      <td className="max-w-[260px] truncate px-4 py-2.5 text-muted">{summarize(log)}</td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={log.status} code={log.statusCode} />
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap tabular-nums">{formatLatency(log.latencyMs)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm">
            <p className="text-muted" aria-live="polite">
              {pagination && pagination.total > 0 ? `Showing ${firstRow}–${lastRow} of ${pagination.total}` : 'No results'}
            </p>
            <div className="flex items-center gap-2">
              <button type="button" className="btn-secondary h-9 px-3" disabled={page <= 1 || logsState === 'loading'} onClick={() => setPage((p) => p - 1)}>
                Previous
              </button>
              <span className="px-1 text-muted">
                Page {Math.min(page, totalPages)} of {totalPages}
              </span>
              <button
                type="button"
                className="btn-secondary h-9 px-3"
                disabled={page >= totalPages || logsState === 'loading'}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </section>
      </div>
      {selectedId && <LogDrawer logId={selectedId} onClose={closeDrawer} />}
    </AppShell>
  );
}
