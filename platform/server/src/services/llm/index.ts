import { env } from '../../config/env.js';
import { GeminiProvider } from './gemini.js';
import type { LLMProvider } from './types.js';

export * from './types.js';

let provider: LLMProvider | null = null;

/** The app-wide provider, created on first use. Tests replace it with setLLMProvider(). */
export function getLLMProvider(): LLMProvider {
  if (!provider) {
    if (!env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not set');
    provider = new GeminiProvider({
      apiKey: env.GEMINI_API_KEY,
      model: env.GEMINI_MODEL,
      fallbackModel: env.GEMINI_FALLBACK_MODEL,
    });
  }
  return provider;
}

export function setLLMProvider(p: LLMProvider | null): void {
  provider = p;
}
