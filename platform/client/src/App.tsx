import { useEffect, useState } from 'react';

type Result = { status: number | null; body: unknown; error?: string };

async function fetchJson(url: string): Promise<Result> {
  try {
    const res = await fetch(url);
    const text = await res.text();
    let body: unknown = text;
    try {
      body = JSON.parse(text);
    } catch {
      /* not JSON */
    }
    return { status: res.status, body };
  } catch (err) {
    return { status: null, body: null, error: (err as Error).message };
  }
}

function Panel({ title, result }: { title: string; result: Result | null }) {
  const ok = result?.status !== null && result?.status !== undefined && result.status < 400;
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-mono text-sm font-semibold text-slate-800">GET {title}</h2>
        {result && (
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              ok ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
            }`}
          >
            {result.status ?? 'network error'}
          </span>
        )}
      </div>
      <pre className="overflow-x-auto rounded-lg bg-slate-900 p-4 text-xs leading-relaxed text-slate-100">
        {result ? (result.error ?? JSON.stringify(result.body, null, 2)) : 'Loading…'}
      </pre>
    </section>
  );
}

export default function App() {
  const [api, setApi] = useState<Result | null>(null);
  const [health, setHealth] = useState<Result | null>(null);

  const load = () => {
    setApi(null);
    setHealth(null);
    fetchJson('/api/v1').then(setApi);
    fetchJson('/health').then(setHealth);
  };

  useEffect(load, []);

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12">
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="flex items-end justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">MinuteHire</h1>
            <p className="text-sm text-slate-500">Stage 2.0 placeholder: API and health check</p>
          </div>
          <button
            onClick={load}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Refresh
          </button>
        </header>
        <Panel title="/api/v1" result={api} />
        <Panel title="/health" result={health} />
      </div>
    </main>
  );
}
