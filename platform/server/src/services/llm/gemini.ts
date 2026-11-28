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

export interface GeminiOptions {
  apiKey: string;
  model: string;
  timeoutMs?: number;
}

export class GeminiProvider implements LLMProvider {
  readonly model: string;
  readonly #apiKey: string;
  readonly #client: GoogleGenAI;
  readonly #timeoutMs: number;

  constructor({ apiKey, model, timeoutMs = LLM_TIMEOUT_MS }: GeminiOptions) {
    this.model = model;
    this.#apiKey = apiKey;
    this.#timeoutMs = timeoutMs;
    this.#client = new GoogleGenAI({ apiKey });
  }

  async generate({ systemPrompt, history, userText }: GenerateInput): Promise<GenerateResult> {
    const contents = toContents([...history, { role: 'user', text: userText }]);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.#timeoutMs);
    const started = performance.now();
    const elapsed = () => Math.round(performance.now() - started);

    try {
      const res = await this.#client.models.generateContent({
        model: this.model,
        contents,
        config: {
          systemInstruction: systemPrompt,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          temperature: 0.6,
          // MINIMAL is rejected by gemini-3.8-flash (HTTP 400); LOW keeps latency down.
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          abortSignal: controller.signal,
        },
      });
      const text = res.text?.trim();
      if (!text) throw new LLMError('UPSTREAM', 'The model returned an empty reply', elapsed());
      return {
        text,
        model: res.modelVersion ?? this.model,
        tokensUsed: res.usageMetadata?.totalTokenCount,
        latencyMs: elapsed(),
      };
    } catch (err) {
      if (err instanceof LLMError) throw err;
      throw this.#toLLMError(err, controller.signal.aborted, elapsed());
    } finally {
      clearTimeout(timer);
    }
  }

  #toLLMError(err: unknown, aborted: boolean, latencyMs: number): LLMError {
    if (aborted) return new LLMError('TIMEOUT', `No reply within ${this.#timeoutMs / 1000}s`, latencyMs);
    const status = err instanceof ApiError ? err.status : undefined;
    const raw = err instanceof Error ? err.message : String(err);
    let type: LLMErrorType = 'UPSTREAM';
    if (status === 429) type = 'RATE_LIMITED';
    else if (status === 401 || status === 403 || /api key not valid|api_key_invalid|permission denied/i.test(raw)) type = 'AUTH';
    return new LLMError(type, this.#scrub(raw), latencyMs, status);
  }

  /** Removes the key and keeps messages short. */
  #scrub(message: string): string {
    const clean = this.#apiKey ? message.split(this.#apiKey).join('[REDACTED]') : message;
    return clean.replace(/key=[A-Za-z0-9_-]+/g, 'key=[REDACTED]').slice(0, 500);
  }
}
