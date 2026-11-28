import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from '../../api/client';
import type { ActivityLogDetail } from '../../api/types';
import { CloseIcon } from '../../components/Icons';
import { ACTION_LABEL, formatDateTime, formatJson, formatLatency, ROLE_LABEL } from './format';
import { StatusBadge } from './StatusBadge';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium tracking-wide text-muted uppercase">{label}</dt>
      <dd className="mt-0.5 text-sm break-words text-ink">{children ?? '—'}</dd>
    </div>
  );
}

function JsonBlock({ title, value }: { title: string; value: unknown }) {
  return (
    <section>
      <h3 className="mb-1.5 text-sm font-semibold text-ink">{title}</h3>
      <pre className="max-h-80 overflow-auto rounded-lg bg-ink p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-slate-100">
        {formatJson(value)}
      </pre>
    </section>
  );
}

export function LogDrawer({ logId, onClose }: { logId: string; onClose: () => void }) {
  const [log, setLog] = useState<ActivityLogDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let cancelled = false;
    setLog(null);
    setError(null);
    api<{ data: ActivityLogDetail }>(`/admin/logs/${logId}`)
      .then((res) => !cancelled && setLog(res.data))
      .catch((err) => !cancelled && setError(err instanceof ApiError ? err.message : 'Could not load this log.'));
    return () => {
      cancelled = true;
    };
  }, [logId]);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="log-drawer-title">
      <button type="button" aria-label="Close log details" className="absolute inset-0 bg-ink/40" onClick={onClose} tabIndex={-1} />
      <div className="absolute inset-y-0 right-0 flex w-full max-w-xl flex-col bg-surface shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 id="log-drawer-title" className="text-base font-semibold text-ink">
              {log ? ACTION_LABEL[log.action] : 'Log details'}
            </h2>
            <p className="truncate font-mono text-xs text-muted">{logId}</p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} className="btn-secondary h-9 w-9 shrink-0" aria-label="Close">
            <CloseIcon width={16} height={16} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {!log && !error && <p className="text-sm text-muted" role="status">Loading…</p>}
          {error && (
            <p role="alert" className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}
          {log && (
            <>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                <Field label="Time">{formatDateTime(log.createdAt)}</Field>
                <Field label="Status">
                  <StatusBadge status={log.status} code={log.statusCode} />
                </Field>
                <Field label="User">{log.user ? `${log.user.name} (${log.user.email})` : 'Unknown'}</Field>
                <Field label="Role">{log.userRole ? ROLE_LABEL[log.userRole] : '—'}</Field>
                <Field label="Model">{log.model ?? '—'}</Field>
                <Field label="Tokens">{log.tokensUsed ?? '—'}</Field>
                <Field label="Latency">{formatLatency(log.latencyMs)}</Field>
                <Field label="IP address">{log.ipAddress ?? '—'}</Field>
                <div className="col-span-2">
                  <Field label="Conversation">{log.conversation ? log.conversation.title : '—'}</Field>
                </div>
                <div className="col-span-2">
                  <Field label="User agent">
                    <span className="font-mono text-xs">{log.userAgent ?? '—'}</span>
                  </Field>
                </div>
              </dl>
              <JsonBlock title="Request" value={log.requestPayload} />
              <JsonBlock title="Response" value={log.responsePayload} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
