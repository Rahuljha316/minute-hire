import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { ApiError } from '../api/client';
import { Logo } from '../components/AppShell';
import { HOME_BY_ROLE, useAuth } from '../auth/AuthContext';

const DEMO = [
  { role: 'Student', email: 'student@minutehire.dev' },
  { role: 'Teacher', email: 'teacher@minutehire.dev' },
  { role: 'Admin', email: 'admin@minutehire.dev' },
];

export function LoginPage() {
  const { status, user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (status === 'authenticated' && user && !submitting) return <Navigate to={HOME_BY_ROLE[user.role]} replace />;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const u = await login(email.trim(), password);
      const from = (location.state as { from?: string } | null)?.from;
      // Only return to the page the user came from if it belongs to their role.
      const home = HOME_BY_ROLE[u.role];
      navigate(from && from.startsWith(home) ? from : home, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign-in failed. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex justify-center">
            <Logo />
          </div>
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-8">
            <h1 className="text-xl font-semibold text-ink">Sign in</h1>
            <p className="mt-1 text-sm text-muted">Talk to your AI tutor or teaching assistant.</p>

            {error && (
              <p role="alert" className="mt-4 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger">
                {error}
              </p>
            )}

            <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-ink">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="field h-11"
                />
              </div>
              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-ink">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="field h-11"
                />
              </div>
              <button type="submit" className="btn-primary h-11 w-full" disabled={submitting || !email || !password}>
                {submitting ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </div>

          <div className="mt-6 rounded-xl border border-line bg-surface/60 p-4 text-sm">
            <p className="font-medium text-ink">Demo accounts</p>
            <ul className="mt-2 space-y-1">
              {DEMO.map((d) => (
                <li key={d.email} className="flex items-center justify-between gap-2">
                  <span className="text-muted">{d.role}</span>
                  <button type="button" onClick={() => setEmail(d.email)} className="truncate font-mono text-xs text-brand hover:underline">
                    {d.email}
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted">Passwords are in the submission notes.</p>
          </div>
        </div>
      </main>
    </div>
  );
}
