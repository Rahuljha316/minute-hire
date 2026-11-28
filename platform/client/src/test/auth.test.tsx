import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TOKEN_KEY } from '../api/client';
import type { Role } from '../api/types';
import { errorBody, makeUser, meRoute, mockFetch } from './mocks';
import { renderApp } from './renderApp';

const emptyConversations = { data: [], pagination: { page: 1, limit: 50, total: 0, totalPages: 0 } };

function loginRoutes(role: Role) {
  return {
    'POST /api/v1/auth/login': (({ body }: { body: any }) =>
      body.password === 'right-password'
        ? [200, { accessToken: `token-${role}`, tokenType: 'Bearer', expiresIn: '8h', user: makeUser(role) }]
        : [401, errorBody('INVALID_CREDENTIALS', 'Invalid email or password')]) as any,
    'GET /api/v1/auth/me': meRoute(role),
    'GET /api/v1/ai/conversations': [200, emptyConversations] as [number, unknown],
    'POST /api/v1/auth/logout': [200, { message: 'Logged out' }] as [number, unknown],
  };
}

async function signIn(user: ReturnType<typeof renderApp>['user'], email: string, password = 'right-password') {
  await user.type(screen.getByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('login and role routing', () => {
  it.each([
    ['STUDENT', '/student', 'Your study tutor'],
    ['TEACHER', '/teacher', 'Your teaching assistant'],
    ['ADMIN', '/admin', 'Admin dashboard'],
  ] as const)('sends a %s to %s after login', async (role, home, heading) => {
    mockFetch({ ...loginRoutes(role), 'GET /api/v1/admin/stats': [500, errorBody('X')], 'GET /api/v1/admin/logs': [500, errorBody('X')] });
    const { user, path } = renderApp('/login');
    await signIn(user, `${role.toLowerCase()}@minutehire.dev`);
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
    expect(path()).toBe(home);
    expect(localStorage.getItem(TOKEN_KEY)).toBe(`token-${role}`);
  });

  it('shows a readable error for wrong credentials and stays on /login', async () => {
    mockFetch(loginRoutes('STUDENT'));
    const { user, path } = renderApp('/login');
    await signIn(user, 'student@minutehire.dev', 'wrong');
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
    expect(path()).toBe('/login');
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('redirects an anonymous visitor from a protected page to /login', async () => {
    mockFetch({});
    const { path } = renderApp('/teacher');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(path()).toBe('/login');
  });

  it("restores the session from localStorage via /auth/me and sends the Bearer token", async () => {
    const { calls } = mockFetch(loginRoutes('TEACHER'));
    const { path } = renderApp('/', { token: 'stored-token' });
    expect(await screen.findByRole('heading', { name: 'Your teaching assistant' })).toBeInTheDocument();
    expect(path()).toBe('/teacher');
    const me = calls.find((c) => c.path === '/api/v1/auth/me')!;
    expect(me.headers.Authorization).toBe('Bearer stored-token');
  });
});

describe('forbidden route', () => {
  it.each([
    ['STUDENT', '/teacher'],
    ['STUDENT', '/admin'],
    ['TEACHER', '/student'],
    ['ADMIN', '/student'],
  ] as const)('a %s opening %s sees /forbidden', async (role, target) => {
    mockFetch(loginRoutes(role));
    const { path } = renderApp(target, { token: 'stored-token' });
    expect(await screen.findByRole('heading', { name: "You don't have access to this page" })).toBeInTheDocument();
    expect(path()).toBe('/forbidden');
  });

  it('shows a 404 page for unknown routes', async () => {
    mockFetch({});
    renderApp('/nope');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});

describe('logout and 401', () => {
  it('calls /auth/logout, clears the token and returns to /login', async () => {
    const { calls } = mockFetch(loginRoutes('STUDENT'));
    const { user, path } = renderApp('/student', { token: 'stored-token' });
    await user.click(await screen.findByRole('button', { name: 'Log out' }));
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(path()).toBe('/login');
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    const logout = calls.find((c) => c.path === '/api/v1/auth/logout')!;
    expect(logout.method).toBe('POST');
    expect(logout.headers.Authorization).toBe('Bearer stored-token');
  });

  it('still clears the token when the logout request fails', async () => {
    mockFetch({ ...loginRoutes('STUDENT'), 'POST /api/v1/auth/logout': [500, errorBody('INTERNAL_ERROR')] });
    const { user, path } = renderApp('/student', { token: 'stored-token' });
    await user.click(await screen.findByRole('button', { name: 'Log out' }));
    await waitFor(() => expect(path()).toBe('/login'));
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('an expired token (401 from /auth/me) clears storage and shows /login', async () => {
    mockFetch({ 'GET /api/v1/auth/me': [401, errorBody('UNAUTHORIZED', 'Invalid or expired token')] });
    const { path } = renderApp('/student', { token: 'expired' });
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(path()).toBe('/login');
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('a 401 on a later API call ends the session', async () => {
    mockFetch({
      'GET /api/v1/auth/me': meRoute('STUDENT'),
      'GET /api/v1/ai/conversations': [401, errorBody('UNAUTHORIZED')],
    });
    const { path } = renderApp('/student', { token: 'stored-token' });
    await waitFor(() => expect(path()).toBe('/login'));
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });
});
