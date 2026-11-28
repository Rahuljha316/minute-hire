import { act } from '@testing-library/react';
import { vi } from 'vitest';
import type { Role, User } from '../api/types';
import type { SpeechRecognitionErrorEventLike, SpeechRecognitionEventLike } from '../hooks/useSpeechRecognition';

/* ---------- fetch ---------- */

export type Reply = [status: number, body?: unknown];
export type Handler = (ctx: { body: any; url: URL; headers: Record<string, string> }) => Reply | Promise<Reply>;
export interface Call {
  method: string;
  path: string;
  url: URL;
  body: any;
  headers: Record<string, string>;
}

/**
 * Stubs global fetch with a route table keyed by "METHOD /path" (query string ignored).
 * A handler can be an array of replies, used in order (the last one repeats).
 */
export function mockFetch(routes: Record<string, Handler | Reply | Reply[]>) {
  const calls: Call[] = [];
  const counters: Record<string, number> = {};
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), 'http://localhost');
    const method = (init.method ?? 'GET').toUpperCase();
    const key = `${method} ${url.pathname}`;
    const headers = (init.headers ?? {}) as Record<string, string>;
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    calls.push({ method, path: url.pathname, url, body, headers });

    let route: Handler | Reply | Reply[] | undefined = routes[key];
    if (route === undefined) {
      // Pattern keys like "GET /api/v1/ai/conversations/:id"
      const match = Object.keys(routes).find((k) => {
        const [m, p] = k.split(' ');
        if (m !== method || !p.includes(':')) return false;
        const re = new RegExp(`^${p.replace(/:[^/]+/g, '[^/]+')}$`);
        return re.test(url.pathname);
      });
      route = match ? routes[match] : undefined;
    }
    if (route === undefined) throw new Error(`Unmocked request: ${key}`);

    let reply: Reply;
    if (typeof route === 'function') reply = await route({ body, url, headers });
    else if (Array.isArray(route[0])) {
      const list = route as Reply[];
      const i = counters[key] ?? 0;
      counters[key] = i + 1;
      reply = list[Math.min(i, list.length - 1)];
    } else reply = route as Reply;

    const [status, payload] = reply;
    return new Response(payload === undefined ? '' : JSON.stringify(payload), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  return { calls, fetchMock };
}

export const errorBody = (code: string, message = code) => ({ error: { code, message, requestId: 'req-1' } });

export function makeUser(role: Role): User {
  const name = { ADMIN: 'Ada Admin', TEACHER: 'Tom Teacher', STUDENT: 'Sam Student' }[role];
  return {
    id: `${role.toLowerCase()}-id`,
    name,
    email: `${role.toLowerCase()}@minutehire.dev`,
    role,
    isActive: true,
    lastLoginAt: null,
    createdAt: '2026-11-28T10:00:00.000Z',
    updatedAt: '2026-11-28T10:00:00.000Z',
  };
}

export const PERMS: Record<Role, string[]> = {
  ADMIN: ['logs:read:all', 'users:read'],
  TEACHER: ['ai:converse', 'conversations:read:own'],
  STUDENT: ['ai:converse', 'conversations:read:own'],
};

export const meRoute = (role: Role): Reply => [200, { user: makeUser(role), permissions: PERMS[role] }];

/* ---------- SpeechRecognition ---------- */

export class MockRecognition {
  static instances: MockRecognition[] = [];
  lang = '';
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null = null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null = null;
  onend: (() => void) | null = null;
  onstart: (() => void) | null = null;
  started = false;
  stopped = false;
  aborted = false;
  private finals: string[] = [];

  constructor() {
    MockRecognition.instances.push(this);
  }
  start() {
    this.started = true;
    this.onstart?.();
  }
  stop() {
    this.stopped = true;
    this.end();
  }
  abort() {
    this.aborted = true;
  }

  /** Emits a result; interim results are replaced by later ones. */
  emit(text: string, isFinal: boolean) {
    const results: any[] = this.finals.map((t) => Object.assign([{ transcript: t }], { isFinal: true }));
    results.push(Object.assign([{ transcript: text }], { isFinal }));
    if (isFinal) this.finals.push(text);
    act(() => this.onresult?.({ resultIndex: 0, results: Object.assign(results, { length: results.length }) } as any));
  }
  fail(error: string) {
    act(() => this.onerror?.({ error }));
  }
  end() {
    act(() => this.onend?.());
  }

  static get last(): MockRecognition {
    return MockRecognition.instances[MockRecognition.instances.length - 1];
  }
}

export function installSpeechRecognition(prefixed = false) {
  MockRecognition.instances = [];
  const w = window as unknown as Record<string, unknown>;
  w[prefixed ? 'webkitSpeechRecognition' : 'SpeechRecognition'] = MockRecognition;
}

/* ---------- speechSynthesis ---------- */

export class MockUtterance {
  lang = '';
  voice: unknown = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public text: string) {}
}

export function installSpeechSynthesis() {
  const spoken: MockUtterance[] = [];
  const synth = {
    speak: vi.fn((u: MockUtterance) => spoken.push(u)),
    cancel: vi.fn(),
    getVoices: vi.fn(() => [
      { lang: 'en-US', name: 'English (US)', default: true, localService: true },
      { lang: 'fr-FR', name: 'French', default: false, localService: true },
    ]),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal('speechSynthesis', synth);
  vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance);
  return {
    synth,
    spoken,
    /** Finishes playback (fires onend of the last queued utterance). */
    finish() {
      const last = spoken[spoken.length - 1];
      act(() => last?.onend?.());
    },
  };
}
