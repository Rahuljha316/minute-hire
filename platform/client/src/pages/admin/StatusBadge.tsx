import type { LogStatus } from '../../api/types';

export function StatusBadge({ status, code }: { status: LogStatus; code?: number | null }) {
  const ok = status === 'SUCCESS';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
        ok ? 'bg-brand-soft text-brand-strong' : 'bg-danger-soft text-danger'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${ok ? 'bg-brand' : 'bg-danger'}`} aria-hidden="true" />
      {ok ? 'Success' : 'Failure'}
      {code ? <span className="font-normal opacity-80">· {code}</span> : null}
    </span>
  );
}
