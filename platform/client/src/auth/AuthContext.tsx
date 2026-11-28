import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, getToken, setToken, setUnauthorizedHandler } from '../api/client';
import type { LoginResponse, MeResponse, Role, User } from '../api/types';

type Status = 'loading' | 'authenticated' | 'anonymous';

interface AuthValue {
  status: Status;
  user: User | null;
  permissions: string[];
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export const HOME_BY_ROLE: Record<Role, string> = {
  ADMIN: '/admin',
  TEACHER: '/teacher',
  STUDENT: '/student',
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>(() => (getToken() ? 'loading' : 'anonymous'));
  const [user, setUser] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);

  const clear = useCallback(() => {
    setToken(null);
    setUser(null);
    setPermissions([]);
    setStatus('anonymous');
  }, []);

  // Any 401 on an authenticated request ends the session; ProtectedRoute then sends the user to /login.
  useEffect(() => {
    setUnauthorizedHandler(clear);
    return () => setUnauthorizedHandler(null);
  }, [clear]);

  // On load: validate the stored token with /auth/me.
  useEffect(() => {
    if (!getToken()) return;
    let cancelled = false;
    api<MeResponse>('/auth/me')
      .then((me) => {
        if (cancelled) return;
        setUser(me.user);
        setPermissions(me.permissions);
        setStatus('authenticated');
      })
      .catch(() => {
        if (!cancelled) clear();
      });
    return () => {
      cancelled = true;
    };
  }, [clear]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api<LoginResponse>('/auth/login', {
      method: 'POST',
      body: { email, password },
      skipAuthRedirect: true,
    });
    setToken(res.accessToken);
    // Permissions come from /auth/me; the login response only has the user.
    let perms: string[] = [];
    try {
      perms = (await api<MeResponse>('/auth/me')).permissions;
    } catch {
      /* non-fatal: the server enforces permissions anyway */
    }
    setUser(res.user);
    setPermissions(perms);
    setStatus('authenticated');
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST', skipAuthRedirect: true });
    } catch {
      /* the token is cleared regardless; it stays valid on the server until it expires */
    }
    clear();
  }, [clear]);

  const value = useMemo(() => ({ status, user, permissions, login, logout }), [status, user, permissions, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
