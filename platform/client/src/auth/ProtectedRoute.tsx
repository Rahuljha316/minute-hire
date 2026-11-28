import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import type { Role } from '../api/types';
import { FullPageSpinner } from '../components/FullPageSpinner';
import { useAuth } from './AuthContext';

/** UI-side guard only: the server enforces every permission on its own. */
export function ProtectedRoute({ role, children }: { role: Role; children: ReactNode }) {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullPageSpinner />;
  if (status === 'anonymous' || !user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== role) return <Navigate to="/forbidden" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}
