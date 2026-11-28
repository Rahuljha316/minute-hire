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
const provider = (timeoutMs?: number) => new GeminiProvider({ apiKey: KEY, model: 'gemini-test-flash', timeoutMs });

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
    expect(r).toEqual({ text: 'Hi!', model: 'gemini-test-flash-001', tokensUsed: 17, latencyMs: expect.any(Number) });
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
