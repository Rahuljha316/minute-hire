import { ApiError, GoogleGenAI, ThinkingLevel, type Content } from '@google/genai';
import { LLMError, type ChatTurn, type GenerateInput, type GenerateResult, type LLMErrorType, type LLMProvider } from './types.js';

export const LLM_TIMEOUT_MS = 15_000;
/** Short replies: they are read aloud (the prompts also cap them at ~120 words). */
export const MAX_REPLY_TOKENS = 300;
/** Thinking tokens count toward maxOutputTokens on Gemini thinking models, so they get their own allowance. */
export const THINKING_ALLOWANCE_TOKENS = 512;
export const MAX_OUTPUT_TOKENS = MAX_REPLY_TOKENS + THINKING_ALLOWANCE_TOKENS;

/**
 * Gemini wants turns that start with the user and alternate. Earlier failed attempts can leave
 * two user turns in a row, so consecutive turns of the same role are merged.
 */
export function toContents(turns: ChatTurn[]): Content[] {
  const contents: Content[] = [];
  for (const turn of turns) {
    const role = turn.role === 'assistant' ? 'model' : 'user';
    if (contents.length === 0 && role === 'model') continue;
    const last = contents.at(-1);
    if (last?.role === role) last.parts!.push({ text: turn.text });
    else contents.push({ role, parts: [{ text: turn.text }] });
  }
  return contents;
}

/** Wait before retrying the same model after a 503/429. */
export const RETRY_DELAY_MS = 800;
/** Overloaded (503) and rate limited (429) are worth one more try; nothing else is. */
const RETRYABLE_STATUSES = new Set([429, 503]);

export interface GeminiOptions {
  apiKey: string;
  model: string;
  /** Used for the last attempt if the primary model is still overloaded or rate limited. */
  fallbackModel?: string;
  /** Total budget for all attempts, waits included. */
  timeoutMs?: number;
  retryDelayMs?: number;
}

class TimeoutSignal extends Error {}

/** setTimeout that rejects as soon as the signal aborts. */
function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(new TimeoutSignal());
    const t = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(new TimeoutSignal());
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export class GeminiProvider implements LLMProvider {
  readonly model: string;
  readonly fallbackModel?: string;
  readonly #apiKey: string;
  readonly #client: GoogleGenAI;
  readonly #timeoutMs: number;
  readonly #retryDelayMs: number;

  constructor({ apiKey, model, fallbackModel, timeoutMs = LLM_TIMEOUT_MS, retryDelayMs = RETRY_DELAY_MS }: GeminiOptions) {
    this.model = model;
    this.fallbackModel = fallbackModel;
    this.#apiKey = apiKey;
    this.#timeoutMs = timeoutMs;
    this.#retryDelayMs = retryDelayMs;
    this.#client = new GoogleGenAI({ apiKey });
  }

  /**
   * Up to three attempts, all inside one timeoutMs budget:
   * primary → (503/429) wait ~800 ms, primary again → (503/429) fallback model once.
   * Auth, 400 and other errors fail immediately.
   */
  async generate({ systemPrompt, history, userText }: GenerateInput): Promise<GenerateResult> {
    const contents = toContents([...history, { role: 'user', text: userText }]);
    const plan: { model: string; delayMs: number }[] = [
      { model: this.model, delayMs: 0 },
      { model: this.model, delayMs: this.#retryDelayMs },
      ...(this.fallbackModel ? [{ model: this.fallbackModel, delayMs: 0 }] : []),
    ];

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.#timeoutMs);
    const started = performance.now();
    const elapsed = () => Math.round(performance.now() - started);
    let attempts = 0;
    let model = this.model;

    try {
      for (let i = 0; ; i++) {
        model = plan[i].model;
        try {
          if (plan[i].delayMs) await sleep(plan[i].delayMs, controller.signal);
          attempts++;
          const res = await this.#client.models.generateContent({
            model,
            contents,
            config: {
              systemInstruction: systemPrompt,
              maxOutputTokens: MAX_OUTPUT_TOKENS,
              temperature: 0.6,
              // MINIMAL is rejected by gemini-3.8-flash (HTTP 400); LOW is the lowest it accepts.
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              abortSignal: controller.signal,
            },
          });
          const text = res.text?.trim();
          if (!text) throw new LLMError('UPSTREAM', 'The model returned an empty reply', elapsed(), undefined, attempts, model);
          return { text, model: res.modelVersion ?? model, tokensUsed: res.usageMetadata?.totalTokenCount, latencyMs: elapsed(), attempts };
        } catch (err) {
          const llmErr = err instanceof LLMError ? err : this.#toLLMError(err, controller.signal.aborted, elapsed(), attempts, model);
          const retry = llmErr.upstreamStatus !== undefined && RETRYABLE_STATUSES.has(llmErr.upstreamStatus) && i + 1 < plan.length;
          if (!retry) throw llmErr;
        }
      }
    } finally {
      clearTimeout(timer);
    }
  }

  #toLLMError(err: unknown, aborted: boolean, latencyMs: number, attempts: number, model: string): LLMError {
    if (aborted || err instanceof TimeoutSignal) {
      return new LLMError('TIMEOUT', `No reply within ${this.#timeoutMs / 1000}s`, latencyMs, undefined, attempts, model);
    }
    const status = err instanceof ApiError ? err.status : undefined;
    const raw = err instanceof Error ? err.message : String(err);
    let type: LLMErrorType = 'UPSTREAM';
    if (status === 429) type = 'RATE_LIMITED';
    else if (status === 401 || status === 403 || /api key not valid|api_key_invalid|permission denied/i.test(raw)) type = 'AUTH';
    return new LLMError(type, this.#scrub(raw), latencyMs, status, attempts, model);
  }

  /** Removes the key and keeps messages short. */
  #scrub(message: string): string {
    const clean = this.#apiKey ? message.split(this.#apiKey).join('[REDACTED]') : message;
    return clean.replace(/key=[A-Za-z0-9_-]+/g, 'key=[REDACTED]').slice(0, 500);
  }
}
