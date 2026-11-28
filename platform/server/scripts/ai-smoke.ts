/**
 * npm run ai:smoke — ONE real Gemini call with the key from server/.env. No database.
 * Prints the model, latency and a short reply. Never prints the key.
 */
import { env } from '../src/config/env.js';
import { SYSTEM_PROMPTS } from '../src/modules/ai/prompts.js';
import { GeminiProvider } from '../src/services/llm/gemini.js';
import { LLMError } from '../src/services/llm/types.js';

async function main() {
  if (!env.GEMINI_API_KEY) {
    console.error('[ai:smoke] GEMINI_API_KEY is not set in server/.env');
    process.exit(1);
  }
  const provider = new GeminiProvider({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL });
  console.log(`[ai:smoke] model (configured): ${provider.model}`);
  try {
    const r = await provider.generate({
      systemPrompt: SYSTEM_PROMPTS.STUDENT,
      history: [],
      userText: 'In one or two sentences, what is photosynthesis?',
    });
    console.log(`[ai:smoke] model (reported):   ${r.model}`);
    console.log(`[ai:smoke] latency:            ${r.latencyMs} ms`);
    console.log(`[ai:smoke] tokens:             ${r.tokensUsed ?? 'n/a'}`);
    console.log(`[ai:smoke] reply:              ${r.text.slice(0, 300)}`);
  } catch (err) {
    if (err instanceof LLMError) {
      console.error(`[ai:smoke] FAILED ${err.type} after ${err.latencyMs} ms${err.upstreamStatus ? ` (HTTP ${err.upstreamStatus})` : ''}: ${err.message}`);
    } else {
      console.error('[ai:smoke] FAILED:', (err as Error)?.message ?? err);
    }
    process.exit(1);
  }
}

void main();
