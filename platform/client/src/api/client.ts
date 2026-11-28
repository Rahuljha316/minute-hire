/**
 * The single API client: adds the Bearer token, parses the standard error format
 * `{ error: { code, message, details?, requestId } }` and turns it into an ApiError with a
 * message that can be shown to the user as-is. A 401 on an authenticated request calls the
 * registered unauthorized handler (AuthContext clears the token and returns to /login).
 */

export const TOKEN_KEY = 'minutehire.token';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  unauthorizedHandler = handler;
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable: the session simply won't survive a reload */
  }
}

interface ServerError {
  code?: string;
  message?: string;
  details?: unknown;
  requestId?: string;
}

/** A readable message for each kind of failure. Server messages are used when they are already clear. */
export function readableMessage(status: number, err: ServerError): string {
  const code = err.code ?? '';
  if (status === 429) return 'Too many requests. Please wait a moment and try again.';
  if (status === 502 || code.startsWith('AI_')) return 'The AI service is busy. Please try again.';
  if (status === 401) {
    return code === 'INVALID_CREDENTIALS' ? 'Invalid email or password.' : 'Your session has ended. Please sign in again.';
  }
  if (status === 403) return 'You do not have permission to do that.';
  if (status === 404) return err.message ?? 'Not found.';
  if (status === 400 && Array.isArray(err.details) && err.details.length > 0) {
    const first = err.details[0] as { path?: string; message?: string };
    if (first?.message) return first.path ? `${first.path}: ${first.message}` : first.message;
  }
  if (status >= 500) return 'Something went wrong on the server. Please try again.';
  return err.message ?? 'Something went wrong. Please try again.';
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | undefined | null>;
  signal?: AbortSignal;
  /** Skip the 401 → logout behaviour (used by the login call itself). */
  skipAuthRedirect?: boolean;
}

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, signal, skipAuthRedirect } = opts;
  let url = `/api/v1${path}`;
  if (query) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
    }
    const qs = params.toString();
    if (qs) url += `?${qs}`;
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check your connection and try again.');
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const err: ServerError = (data as { error?: ServerError } | null)?.error ?? {};
    if (res.status === 401 && token && !skipAuthRedirect) unauthorizedHandler?.();
    throw new ApiError(res.status, err.code ?? `HTTP_${res.status}`, readableMessage(res.status, err), err.details, err.requestId);
  }
  return data as T;
}
