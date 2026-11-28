import { Op } from 'sequelize';
import { env } from '../../config/env.js';
import { ActivityLog, Conversation, Message, User } from '../../models/index.js';
import type { Migration } from '../migrations/_types.js';

const SAMPLE_TITLES = ['Sample: lesson plan ideas', 'Sample: photosynthesis questions'];

/**
 * Development only: a few conversations, messages and activity logs so the Admin dashboard
 * has data from the start. In test and production this seed does nothing.
 */
export const up: Migration = async ({ context: { sequelize } }) => {
  if (env.NODE_ENV !== 'development') return;

  const [teacher, student] = await Promise.all([
    User.findOne({ where: { email: 'teacher@minutehire.dev' } }),
    User.findOne({ where: { email: 'student@minutehire.dev' } }),
  ]);
  if (!teacher || !student) return;

  const samples = [
    {
      user: teacher,
      title: SAMPLE_TITLES[0],
      turns: [
        ['How can I introduce fractions to 10-year-olds?', 'Start with pizza slices: let them split one pizza into halves, then quarters, and compare the pieces.'],
        ['Give me a 5-minute warm-up.', 'Ask each student to fold a paper strip into equal parts and label each part as a fraction.'],
      ],
    },
    {
      user: student,
      title: SAMPLE_TITLES[1],
      turns: [['What does chlorophyll do?', 'Chlorophyll absorbs light energy, mostly red and blue light, which the plant uses to make sugar.']],
    },
  ] as const;

  await sequelize.transaction(async (transaction) => {
    for (const s of samples) {
      const [conversation, created] = await Conversation.findOrCreate({
        where: { userId: s.user.id, title: s.title },
        defaults: { userId: s.user.id, title: s.title, roleContext: s.user.role as 'TEACHER' | 'STUDENT' },
        transaction,
      });
      if (!created) continue;

      for (const [question, answer] of s.turns) {
        await Message.create({ conversationId: conversation.id, sender: 'USER', content: question, inputMode: 'VOICE' }, { transaction });
        await Message.create({ conversationId: conversation.id, sender: 'ASSISTANT', content: answer, inputMode: 'TEXT' }, { transaction });
        await ActivityLog.create(
          {
            userId: s.user.id,
            userRole: s.user.role,
            action: 'AI_INTERACTION',
            conversationId: conversation.id,
            requestPayload: { text: question, inputMode: 'VOICE' },
            responsePayload: { reply: answer },
            status: 'SUCCESS',
            statusCode: 200,
            latencyMs: 900 + Math.floor(Math.random() * 600),
            model: 'sample-data',
            tokensUsed: 120,
            ipAddress: '127.0.0.1',
            userAgent: 'seed',
          },
          { transaction },
        );
      }
      await ActivityLog.create(
        {
          userId: s.user.id,
          userRole: s.user.role,
          action: 'LOGIN',
          conversationId: null,
          status: 'SUCCESS',
          statusCode: 200,
          ipAddress: '127.0.0.1',
          userAgent: 'seed',
        },
        { transaction },
      );
    }

    // One failed login sample, written only once together with the first sample conversation.
    const anyFailed = await ActivityLog.count({ where: { action: 'LOGIN_FAILED', userAgent: 'seed' }, transaction });
    if (anyFailed === 0) {
      await ActivityLog.create(
        {
          userId: null,
          userRole: null,
          action: 'LOGIN_FAILED',
          conversationId: null,
          requestPayload: { email: 'unknown@example.com' },
          status: 'FAILURE',
          statusCode: 401,
          ipAddress: '127.0.0.1',
          userAgent: 'seed',
        },
        { transaction },
      );
    }
  });
};

export const down: Migration = async () => {
  await Conversation.destroy({ where: { title: { [Op.in]: SAMPLE_TITLES } } });
  await ActivityLog.destroy({ where: { userAgent: 'seed' } });
};
