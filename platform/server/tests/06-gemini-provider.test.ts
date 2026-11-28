import { beforeEach, describe, expect, it, vi } from 'vitest';

// The Google SDK is mocked: these tests never reach the network.
const generateContent = vi.fn();
vi.mock('@google/genai', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@google/genai')>();
  return {
    ...actual,
    GoogleGenAI: vi.fn().mockImplementation(() => ({ models: { generateContent } })),
  };
});

const { ApiError } = await import('@google/genai');
const { GeminiProvider, MAX_OUTPUT_TOKENS, toContents } = await import('../src/services/llm/gemini.js');
const { LLMError } = await import('../src/services/llm/types.js');

const KEY = 'AIzaSyFAKE-provider-test-key-9876543210';
const input = { systemPrompt: 'sys', history: [], userText: 'hello' };
const provider = (timeoutMs?: number, extra: { fallbackModel?: string; retryDelayMs?: number } = {}) =>
  new GeminiProvider({ apiKey: KEY, model: 'gemini-test-flash', timeoutMs, retryDelayMs: 5, ...extra });

const failWith = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return e as InstanceType<typeof LLMError>;
  }
  throw new Error('expected a rejection');
};

beforeEach(() => {
  generateContent.mockReset();
});

describe('GeminiProvider', () => {
  it('returns text, model, tokens and latency, and sends the system prompt and short-reply config', async () => {
    generateContent.mockResolvedValue({ text: ' Hi! ', modelVersion: 'gemini-test-flash-001', usageMetadata: { totalTokenCount: 17 } });
    const r = await provider().generate({ systemPrompt: 'sys', history: [{ role: 'assistant', text: 'earlier' }], userText: 'hello' });
    expect(r).toEqual({ text: 'Hi!', model: 'gemini-test-flash-001', tokensUsed: 17, latencyMs: expect.any(Number), attempts: 1 });
    const args = generateContent.mock.calls[0][0];
    expect(args.model).toBe('gemini-test-flash');
    expect(args.config).toMatchObject({ systemInstruction: 'sys', maxOutputTokens: MAX_OUTPUT_TOKENS });
    expect(args.config.abortSignal).toBeInstanceOf(AbortSignal);
  });

  it('times out with AbortController → TIMEOUT', async () => {
    generateContent.mockImplementation(
      ({ config }: { config: { abortSignal: AbortSignal } }) =>
        new Promise((_res, rej) => config.abortSignal.addEventListener('abort', () => rej(new Error('aborted')))),
    );
    const err = await failWith(provider(30).generate(input));
    expect(err).toBeInstanceOf(LLMError);
    expect(err.type).toBe('TIMEOUT');
  });

  it('maps HTTP 429 → RATE_LIMITED', async () => {
    generateContent.mockRejectedValue(new ApiError({ message: 'Resource has been exhausted', status: 429 }));
    const err = await failWith(provider().generate(input));
    expect([err.type, err.upstreamStatus]).toEqual(['RATE_LIMITED', 429]);
    expect(err.attempts).toBe(2); // retried once; no fallback configured
  });

  it.each([
    [400, 'API key not valid. Please pass a valid API key.'],
    [401, 'Unauthorized'],
    [403, 'Forbidden'],
  ])('maps %s (%s) → AUTH', async (status, message) => {
    generateContent.mockRejectedValue(new ApiError({ message, status }));
    expect((await failWith(provider().generate(input))).type).toBe('AUTH');
  });

  it('maps other errors and empty replies → UPSTREAM', async () => {
    generateContent.mockRejectedValue(new ApiError({ message: 'Internal', status: 500 }));
    expect((await failWith(provider().generate(input))).type).toBe('UPSTREAM');
    generateContent.mockResolvedValue({ text: '' });
    expect((await failWith(provider().generate(input))).type).toBe('UPSTREAM');
  });

  it('never puts the API key in an error message', async () => {
    generateContent.mockRejectedValue(new Error(`request to https://x/v1?key=${KEY} failed for ${KEY}`));
    const err = await failWith(provider().generate(input));
    expect(err.message.includes(KEY)).toBe(false);
    expect(JSON.stringify(err).includes(KEY)).toBe(false);
  });
});

describe('GeminiProvider retry and fallback (503/429)', () => {
  const overloaded = () => new ApiError({ message: 'This model is currently experiencing high demand.', status: 503 });
  const ok = (text = 'Recovered.') => ({ text, usageMetadata: { totalTokenCount: 9 } });
  const modelsCalled = () => generateContent.mock.calls.map((c) => c[0].model);
  const withFallback = (timeoutMs?: number, retryDelayMs = 5) =>
    provider(timeoutMs, { fallbackModel: 'gemini-fallback-flash', retryDelayMs });

  it('503 then success: retries once on the same model', async () => {
    generateContent.mockRejectedValueOnce(overloaded()).mockResolvedValueOnce(ok());
    const r = await withFallback().generate(input);
    expect(r).toMatchObject({ text: 'Recovered.', model: 'gemini-test-flash', attempts: 2 });
    expect(modelsCalled()).toEqual(['gemini-test-flash', 'gemini-test-flash']);
  });

  it('waits ~retryDelayMs before the retry', async () => {
    generateContent.mockRejectedValueOnce(overloaded()).mockResolvedValueOnce(ok());
    const started = performance.now();
    await withFallback(undefined, 120).generate(input);
    expect(performance.now() - started).toBeGreaterThanOrEqual(110);
  });

  it('503, 503 → the fallback model succeeds, and its name is reported', async () => {
    generateContent.mockRejectedValueOnce(overloaded()).mockRejectedValueOnce(overloaded()).mockResolvedValueOnce(ok('From fallback.'));
    const r = await withFallback().generate(input);
    expect(r).toMatchObject({ text: 'From fallback.', model: 'gemini-fallback-flash', attempts: 3 });
    expect(modelsCalled()).toEqual(['gemini-test-flash', 'gemini-test-flash', 'gemini-fallback-flash']);
  });

  it('429, 429 → fallback too (rate limits are retried like overload)', async () => {
    const limited = new ApiError({ message: 'Resource exhausted', status: 429 });
    generateContent.mockRejectedValueOnce(limited).mockRejectedValueOnce(limited).mockResolvedValueOnce(ok());
    expect((await withFallback().generate(input)).attempts).toBe(3);
  });

  it('all three fail → error with attempts = 3 and the fallback as the last model', async () => {
    generateContent.mockRejectedValue(overloaded());
    const err = await failWith(withFallback().generate(input));
    expect(err).toMatchObject({ type: 'UPSTREAM', upstreamStatus: 503, attempts: 3, model: 'gemini-fallback-flash' });
    expect(generateContent).toHaveBeenCalledTimes(3);
  });

  it.each([
    [400, 'API key not valid. Please pass a valid API key.'],
    [401, 'Unauthorized'],
    [403, 'Forbidden'],
    [400, 'Thinking level MINIMAL is not supported for this model.'],
    [500, 'Internal'],
  ])('%s (%s) is not retried', async (status, message) => {
    generateContent.mockRejectedValue(new ApiError({ message, status }));
    const err = await failWith(withFallback().generate(input));
    expect(err.attempts).toBe(1);
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it('all attempts share one total timeout (a slow retry is cut off, no fallback after the deadline)', async () => {
    generateContent
      .mockRejectedValueOnce(overloaded())
      .mockImplementation(
        ({ config }: { config: { abortSignal: AbortSignal } }) =>
          new Promise((_res, rej) => config.abortSignal.addEventListener('abort', () => rej(new Error('aborted')))),
      );
    const started = performance.now();
    const err = await failWith(withFallback(150).generate(input));
    const took = performance.now() - started;
    expect(err).toMatchObject({ type: 'TIMEOUT', attempts: 2 });
    expect(took).toBeLessThan(400);
    expect(generateContent).toHaveBeenCalledTimes(2);
  });

  it('the deadline also cuts the wait before a retry', async () => {
    generateContent.mockRejectedValue(overloaded());
    const started = performance.now();
    const err = await failWith(withFallback(60, 5_000).generate(input));
    expect(err).toMatchObject({ type: 'TIMEOUT', attempts: 1 });
    expect(performance.now() - started).toBeLessThan(500);
  });
});

describe('toContents', () => {
  it('drops leading assistant turns and merges consecutive same-role turns', () => {
    expect(
      toContents([
        { role: 'assistant', text: 'a0' },
        { role: 'user', text: 'u1' },
        { role: 'user', text: 'u1 retry' },
        { role: 'assistant', text: 'a1' },
        { role: 'user', text: 'u2' },
      ]),
    ).toEqual([
      { role: 'user', parts: [{ text: 'u1' }, { text: 'u1 retry' }] },
      { role: 'model', parts: [{ text: 'a1' }] },
      { role: 'user', parts: [{ text: 'u2' }] },
    ]);
  });
});
