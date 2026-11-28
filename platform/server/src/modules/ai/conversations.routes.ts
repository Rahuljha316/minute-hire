import { Router, type Request } from 'express';
import { rateLimit } from 'express-rate-limit';
import { Op } from 'sequelize';
import { z } from 'zod';
import { sequelize } from '../../config/database.js';
import { env } from '../../config/env.js';
import { INPUT_MODES, type RoleContext } from '../../db/constants.js';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { AppError } from '../../middleware/errorHandler.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { Conversation, Message } from '../../models/index.js';
import { getLLMProvider, LLMError, type ChatTurn, type LLMErrorType } from '../../services/llm/index.js';
import { activityLogService } from '../activity/activityLog.service.js';
import { systemPromptFor } from './prompts.js';

export const conversationsRouter = Router();

export const DEFAULT_TITLE = 'New conversation';
export const TITLE_MAX = 60;
export const HISTORY_LIMIT = 10;
export const MESSAGE_RATE_LIMIT = { windowMs: 60_000, limit: 20 };

const ERROR_CODES: Record<LLMErrorType, string> = {
  TIMEOUT: 'AI_TIMEOUT',
  RATE_LIMITED: 'AI_RATE_LIMITED',
  AUTH: 'AI_UPSTREAM_ERROR',
  UPSTREAM: 'AI_UPSTREAM_ERROR',
};
const ERROR_MESSAGES: Record<LLMErrorType, string> = {
  TIMEOUT: 'The AI service did not reply in time. Please try again.',
  RATE_LIMITED: 'The AI service is busy right now. Please try again in a moment.',
  AUTH: 'The AI service is unavailable. Please try again later.',
  UPSTREAM: 'The AI service returned an error. Please try again.',
};

const createBody = z.object({ title: z.string().trim().min(1).max(200).optional() }).strict();
const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
const idParams = z.object({ id: z.string().uuid('Conversation id must be a UUID') });
const messageBody = z
  .object({
    text: z.string().trim().min(1, 'Text is required').max(2000, 'Text must be at most 2000 characters'),
    inputMode: z.enum(INPUT_MODES),
  })
  .strict();

/** Per-user limit on AI calls, to protect the Gemini free tier. Runs after authenticate. */
const messageLimiter = rateLimit({
  windowMs: MESSAGE_RATE_LIMIT.windowMs,
  limit: env.NODE_ENV === 'test' ? 1000 : MESSAGE_RATE_LIMIT.limit,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `user:${req.user!.id}`,
  handler: (_req, _res, next) =>
    next(new AppError(429, 'RATE_LIMITED', 'Too many messages, please wait a minute and try again')),
});

/** The role comes from the authenticated user (JWT), never from the request body. */
const roleContextOf = (req: Request) => req.user!.role as RoleContext;

/** Owner-only lookup. Another user's conversation is a 404, so its existence is not revealed. */
async function findOwnConversation(req: Request, id: string) {
  const conversation = await Conversation.findOne({ where: { id, userId: req.user!.id } });
  if (!conversation) throw new AppError(404, 'NOT_FOUND', 'Conversation not found');
  return conversation;
}

export function titleFrom(text: string): string {
  const oneLine = text.replace(/\s+/g, ' ').trim();
  if (oneLine.length <= TITLE_MAX) return oneLine;
  const cut = oneLine.slice(0, TITLE_MAX - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 30 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

// POST /api/v1/ai/conversations
conversationsRouter.post('/', authenticate, authorize('ai:converse'), validateBody(createBody), async (req, res) => {
  const { title } = req.body as z.infer<typeof createBody>;
  const conversation = await Conversation.create({
    userId: req.user!.id,
    title: title ?? DEFAULT_TITLE,
    roleContext: roleContextOf(req),
  });
  res.status(201).json({ data: conversation });
});

// GET /api/v1/ai/conversations
conversationsRouter.get(
  '/',
  authenticate,
  authorize('conversations:read:own'),
  validateQuery(listQuery),
  async (req, res) => {
    const q = res.locals.query as z.infer<typeof listQuery>;
    const { rows, count } = await Conversation.findAndCountAll({
      where: { userId: req.user!.id },
      order: [
        ['createdAt', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: q.limit,
      offset: (q.page - 1) * q.limit,
    });
    res.json({
      data: rows,
      pagination: { page: q.page, limit: q.limit, total: count, totalPages: Math.ceil(count / q.limit) },
    });
  },
);

// GET /api/v1/ai/conversations/:id
conversationsRouter.get(
  '/:id',
  authenticate,
  authorize('conversations:read:own'),
  validateParams(idParams),
  async (req, res) => {
    const { id } = res.locals.params as z.infer<typeof idParams>;
    const conversation = await findOwnConversation(req, id);
    const messages = await Message.findAll({
      where: { conversationId: conversation.id },
      order: [
        ['createdAt', 'ASC'],
        ['id', 'ASC'],
      ],
    });
    res.json({ data: { ...conversation.toJSON(), messages } });
  },
);

// POST /api/v1/ai/conversations/:id/messages (PLAN.md §6)
conversationsRouter.post(
  '/:id/messages',
  authenticate,
  authorize('ai:converse'),
  messageLimiter,
  validateParams(idParams),
  validateBody(messageBody),
  async (req, res) => {
    const { id } = res.locals.params as z.infer<typeof idParams>;
    const { text, inputMode } = req.body as z.infer<typeof messageBody>;
    const conversation = await findOwnConversation(req, id);
    const requestPayload = { conversationId: conversation.id, text, inputMode };

    // a. Save the USER message on its own (no transaction). It is kept even if the AI call fails.
    const userMessage = await Message.create({ conversationId: conversation.id, sender: 'USER', content: text, inputMode });
    if (conversation.title === DEFAULT_TITLE) {
      const userMessages = await Message.count({ where: { conversationId: conversation.id, sender: 'USER' } });
      if (userMessages === 1) await conversation.update({ title: titleFrom(text) });
    }

    // b. Recent history and the role prompt, then the provider call OUTSIDE any transaction.
    const recent = await Message.findAll({
      where: { conversationId: conversation.id, id: { [Op.ne]: userMessage.id } },
      order: [
        ['createdAt', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: HISTORY_LIMIT,
    });
    const history: ChatTurn[] = recent
      .reverse()
      .map((m) => ({ role: m.sender === 'ASSISTANT' ? 'assistant' : 'user', text: m.content }));

    const provider = getLLMProvider();
    const started = performance.now();
    let result;
    try {
      result = await provider.generate({ systemPrompt: systemPromptFor(roleContextOf(req)), history, userText: text });
    } catch (err) {
      // d. Failure: AI_ERROR log on its own, then 502. The USER message stays.
      const llmErr =
        err instanceof LLMError
          ? err
          : new LLMError('UPSTREAM', 'Unexpected AI provider error', Math.round(performance.now() - started));
      if (!(err instanceof LLMError)) console.error(`[ai] ${req.id} unexpected provider error`, err);
      const code = ERROR_CODES[llmErr.type];
      await activityLogService.record(req, {
        action: 'AI_ERROR',
        status: 'FAILURE',
        statusCode: 502,
        conversationId: conversation.id,
        requestPayload,
        responsePayload: {
          errorCode: code,
          errorType: llmErr.type,
          error: llmErr.message,
          attempts: llmErr.attempts,
          ...(llmErr.upstreamStatus !== undefined && { upstreamStatus: llmErr.upstreamStatus }),
        },
        latencyMs: llmErr.latencyMs,
        model: llmErr.model ?? provider.model,
      });
      throw new AppError(502, code, ERROR_MESSAGES[llmErr.type], { userMessageId: userMessage.id });
    }

    // c. Success: ASSISTANT message and AI_INTERACTION log in ONE short transaction.
    const reply = result.text;
    const assistantMessage = await sequelize.transaction(async (transaction) => {
      const message = await Message.create(
        { conversationId: conversation.id, sender: 'ASSISTANT', content: reply, inputMode },
        { transaction },
      );
      await activityLogService.record(
        req,
        {
          action: 'AI_INTERACTION',
          status: 'SUCCESS',
          statusCode: 201,
          conversationId: conversation.id,
          requestPayload,
          responsePayload: { reply, attempts: result.attempts ?? 1 },
          latencyMs: result.latencyMs,
          model: result.model,
          tokensUsed: result.tokensUsed ?? null,
        },
        transaction,
      );
      return message;
    });

    res.status(201).json({ reply, message: assistantMessage, conversationId: conversation.id });
  },
);
