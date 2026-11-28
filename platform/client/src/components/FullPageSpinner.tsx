export function FullPageSpinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas" role="status" aria-live="polite">
      <span className="h-6 w-6 rounded-full border-2 border-line border-t-brand motion-safe:animate-spin" aria-hidden="true" />
      <span className="ml-3 text-sm text-muted">{label}</span>
    </div>
  );
}
