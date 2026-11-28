import { AppShell } from '../components/AppShell';

export function AdminPage() {
  return (
    <AppShell>
      <div className="mx-auto w-full max-w-7xl px-4 py-8">
        <h1 className="text-xl font-semibold">Admin dashboard</h1>
        <p className="mt-1 text-sm text-muted">Activity logs and statistics.</p>
      </div>
    </AppShell>
  );
}
