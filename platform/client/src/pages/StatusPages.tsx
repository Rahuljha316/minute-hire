import { Link } from 'react-router';
import { HOME_BY_ROLE, useAuth } from '../auth/AuthContext';

function StatusPage({ code, title, text }: { code: string; title: string; text: string }) {
  const { user } = useAuth();
  const home = user ? HOME_BY_ROLE[user.role] : '/login';
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4">
      <div className="max-w-md text-center">
        <p className="text-sm font-semibold text-brand">{code}</p>
        <h1 className="mt-2 text-2xl font-semibold text-ink">{title}</h1>
        <p className="mt-2 text-muted">{text}</p>
        <Link to={home} className="btn-primary mt-6 h-10 px-5 text-sm">
          {user ? 'Go to my page' : 'Go to sign in'}
        </Link>
      </div>
    </main>
  );
}

export function ForbiddenPage() {
  return (
    <StatusPage
      code="403"
      title="You don't have access to this page"
      text="This page belongs to a different role. Your own page is one click away."
    />
  );
}

export function NotFoundPage() {
  return <StatusPage code="404" title="Page not found" text="The page you are looking for does not exist or has moved." />;
}
