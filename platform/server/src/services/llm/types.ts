export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface GenerateInput {
  systemPrompt: string;
  /** Earlier turns, oldest first. Does not include userText. */
  history: ChatTurn[];
  userText: string;
}

export interface GenerateResult {
  text: string;
  model: string;
  tokensUsed?: number;
  latencyMs: number;
}

export interface LLMProvider {
  readonly model: string;
  generate(input: GenerateInput): Promise<GenerateResult>;
}

export type LLMErrorType = 'TIMEOUT' | 'RATE_LIMITED' | 'AUTH' | 'UPSTREAM';

/** A provider failure with a safe message (never contains the API key). */
export class LLMError extends Error {
  constructor(
    public readonly type: LLMErrorType,
    message: string,
    public readonly latencyMs: number,
    public readonly upstreamStatus?: number,
  ) {
    super(message);
    this.name = 'LLMError';
  }
}
