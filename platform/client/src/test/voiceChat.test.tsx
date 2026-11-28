import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { chunkText, pickVoice } from '../hooks/useSpeechSynthesis';
import { errorBody, installSpeechRecognition, installSpeechSynthesis, meRoute, MockRecognition, mockFetch, type Reply } from './mocks';
import { renderApp } from './renderApp';

const CONV_ID = '11111111-1111-4111-8111-111111111111';
const conversation = (title = 'New conversation') => ({
  id: CONV_ID,
  userId: 'student-id',
  title,
  roleContext: 'STUDENT',
  createdAt: '2026-11-28T10:00:00.000Z',
  updatedAt: '2026-11-28T10:00:00.000Z',
});
const reply = (text: string, inputMode = 'VOICE'): Reply => [
  201,
  {
    reply: text,
    conversationId: CONV_ID,
    message: { id: `m-${text.length}`, conversationId: CONV_ID, sender: 'ASSISTANT', content: text, inputMode, createdAt: '2026-11-28T10:00:01.000Z' },
  },
];

function routes(messageReplies: Reply | Reply[], extra: Record<string, any> = {}) {
  return {
    'GET /api/v1/auth/me': meRoute('STUDENT'),
    'GET /api/v1/ai/conversations': [200, { data: [], pagination: { page: 1, limit: 50, total: 0, totalPages: 0 } }] as Reply,
    'POST /api/v1/ai/conversations': [201, { data: conversation() }] as Reply,
    [`POST /api/v1/ai/conversations/${CONV_ID}/messages`]: messageReplies,
    ...extra,
  };
}

const state = () => screen.getByTestId('voice-state');
const micButton = () => screen.getByRole('button', { name: /start conversation|stop listening|interrupt and speak/i });

async function openStudent() {
  const utils = renderApp('/student', { token: 't' });
  await screen.findByRole('heading', { name: 'Your study tutor' });
  return utils;
}

describe('voice state transitions', () => {
  beforeEach(() => {
    installSpeechRecognition();
  });

  it('cycles idle → listening → thinking → speaking → idle and sends the transcript as VOICE', async () => {
    const tts = installSpeechSynthesis();
    let resolveMessage!: (r: Reply) => void;
    const { calls } = mockFetch(routes([0, null] as any, {
      [`POST /api/v1/ai/conversations/${CONV_ID}/messages`]: () => new Promise<Reply>((r) => (resolveMessage = r)),
    }));
    const { user } = await openStudent();

    expect(state()).toHaveTextContent('Ready');
    await user.click(micButton());
    expect(state()).toHaveTextContent('Listening…');
    const rec = MockRecognition.last;
    expect(rec.started).toBe(true);
    expect(rec.interimResults).toBe(true);
    expect(rec.lang).toBe(navigator.language);

    rec.emit('what is photo', false);
    expect(screen.getByTestId('interim-transcript')).toHaveTextContent('what is photo');
    rec.emit('What is photosynthesis?', true);
    rec.end();

    await waitFor(() => expect(state()).toHaveTextContent('Thinking…'));
    expect(screen.getByText('What is photosynthesis?')).toBeInTheDocument();
    await waitFor(() => expect(calls.some((c) => c.path.endsWith('/messages'))).toBe(true));
    const sent = calls.find((c) => c.path.endsWith('/messages'))!;
    expect(sent.body).toEqual({ text: 'What is photosynthesis?', inputMode: 'VOICE' });

    resolveMessage(reply('Plants turn light into food. What do they need besides light?'));
    await waitFor(() => expect(state()).toHaveTextContent('Speaking…'));
    expect(screen.getByText('Plants turn light into food. What do they need besides light?')).toBeInTheDocument();
    expect(tts.synth.speak).toHaveBeenCalled();
    expect(tts.spoken.map((u) => u.text).join(' ')).toBe('Plants turn light into food. What do they need besides light?');
    expect(tts.spoken[0].lang).toBe('en-US');

    tts.finish();
    await waitFor(() => expect(state()).toHaveTextContent('Ready'));
  });

  it('"Stop speaking" cancels playback and returns to idle', async () => {
    const tts = installSpeechSynthesis();
    mockFetch(routes(reply('A long answer.')));
    const { user } = await openStudent();

    await user.click(micButton());
    MockRecognition.last.emit('Hello', true);
    MockRecognition.last.end();
    await waitFor(() => expect(state()).toHaveTextContent('Speaking…'));

    await user.click(screen.getByRole('button', { name: 'Stop speaking' }));
    expect(tts.synth.cancel).toHaveBeenCalled();
    expect(state()).toHaveTextContent('Ready');
    // A late onend from the cancelled utterance does not change anything.
    tts.finish();
    expect(state()).toHaveTextContent('Ready');
  });

  it('works with the prefixed webkitSpeechRecognition', async () => {
    delete (window as any).SpeechRecognition;
    installSpeechRecognition(true);
    installSpeechSynthesis();
    mockFetch(routes(reply('Hi')));
    const { user } = await openStudent();
    expect(screen.queryByText(/Voice works best in Chrome or Edge/)).not.toBeInTheDocument();
    await user.click(micButton());
    expect(state()).toHaveTextContent('Listening…');
  });

  it('explains how to allow the microphone when permission is denied', async () => {
    installSpeechSynthesis();
    mockFetch(routes(reply('Hi')));
    const { user } = await openStudent();
    await user.click(micButton());
    MockRecognition.last.fail('not-allowed');
    MockRecognition.last.end();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Microphone access is blocked');
    expect(alert).toHaveTextContent(/address bar/);
    expect(state()).toHaveTextContent('Ready');
  });

  it('tells the user when nothing was heard', async () => {
    installSpeechSynthesis();
    const { calls } = mockFetch(routes(reply('Hi')));
    const { user } = await openStudent();
    await user.click(micButton());
    MockRecognition.last.end();
    expect(await screen.findByRole('alert')).toHaveTextContent("I didn't hear anything");
    expect(calls.some((c) => c.path.endsWith('/messages'))).toBe(false);
  });
});

describe('typed fallback', () => {
  it('shows the Chrome/Edge banner without speech recognition and still sends typed text as TEXT', async () => {
    installSpeechSynthesis();
    const { calls } = mockFetch(routes(reply('Fractions are parts of a whole.', 'TEXT')));
    const { user } = await openStudent();

    expect(screen.getByText(/Voice works best in Chrome or Edge/)).toBeInTheDocument();
    expect(micButton()).toBeDisabled();

    await user.type(screen.getByLabelText('Type a message'), 'What is a fraction?');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('Fractions are parts of a whole.')).toBeInTheDocument();
    const sent = calls.find((c) => c.path.endsWith('/messages'))!;
    expect(sent.body).toEqual({ text: 'What is a fraction?', inputMode: 'TEXT' });
    expect(calls.filter((c) => c.method === 'POST' && c.path === '/api/v1/ai/conversations')).toHaveLength(1);
    expect(screen.getByLabelText('Type a message')).toHaveValue('');
  });

  it('the text input is available alongside voice, and Enter sends', async () => {
    installSpeechRecognition();
    installSpeechSynthesis();
    const { calls } = mockFetch(routes(reply('Sure.', 'TEXT')));
    const { user } = await openStudent();
    expect(screen.queryByText(/Voice works best/)).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Type a message'), 'Quiz me{Enter}');
    expect(await screen.findByText('Sure.')).toBeInTheDocument();
    expect(calls.find((c) => c.path.endsWith('/messages'))!.body.inputMode).toBe('TEXT');
  });
});

describe('API errors', () => {
  it('a 502 shows "The AI service is busy" and Retry resends the same text', async () => {
    installSpeechSynthesis();
    const { calls } = mockFetch(
      routes([
        [502, errorBody('AI_UPSTREAM_ERROR', 'The AI service returned an error.')],
        reply('Here is your answer.', 'TEXT'),
      ]),
    );
    const { user } = await openStudent();

    await user.type(screen.getByLabelText('Type a message'), 'Explain gravity');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The AI service is busy');
    expect(state()).toHaveTextContent('Ready');
    // The user's message stays visible.
    expect(screen.getByText('Explain gravity')).toBeInTheDocument();

    await user.click(within(alert).getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Here is your answer.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    const sends = calls.filter((c) => c.path.endsWith('/messages'));
    expect(sends).toHaveLength(2);
    expect(sends[1].body).toEqual(sends[0].body);
    expect(sends[1].body).toEqual({ text: 'Explain gravity', inputMode: 'TEXT' });
    // Still one conversation and one visible copy of the question.
    expect(calls.filter((c) => c.method === 'POST' && c.path === '/api/v1/ai/conversations')).toHaveLength(1);
    expect(screen.getAllByText('Explain gravity')).toHaveLength(1);
  });

  it('a 429 asks the user to wait a moment', async () => {
    installSpeechSynthesis();
    mockFetch(routes([429, errorBody('RATE_LIMITED', 'Too many messages')]));
    const { user } = await openStudent();
    await user.type(screen.getByLabelText('Type a message'), 'Hi{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('Please wait a moment');
  });
});

describe('conversation sidebar', () => {
  it('lists conversations, reopens one with its history, and starts a new one', async () => {
    installSpeechSynthesis();
    mockFetch(
      routes(reply('x'), {
        'GET /api/v1/ai/conversations': [200, { data: [conversation('Photosynthesis basics')], pagination: { page: 1, limit: 50, total: 1, totalPages: 1 } }],
        [`GET /api/v1/ai/conversations/${CONV_ID}`]: [
          200,
          {
            data: {
              ...conversation('Photosynthesis basics'),
              messages: [
                { id: 'a', conversationId: CONV_ID, sender: 'USER', content: 'What is photosynthesis?', inputMode: 'VOICE', createdAt: '' },
                { id: 'b', conversationId: CONV_ID, sender: 'ASSISTANT', content: 'It is how plants make food.', inputMode: 'VOICE', createdAt: '' },
              ],
            },
          },
        ],
      }),
    );
    const { user } = await openStudent();

    const history = screen.getAllByRole('navigation', { name: 'Conversation history' })[0];
    await user.click(await within(history).findByRole('button', { name: /Photosynthesis basics/ }));
    expect(await screen.findByText('It is how plants make food.')).toBeInTheDocument();
    expect(screen.getByText('What is photosynthesis?')).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: 'New conversation' })[0]);
    expect(screen.queryByText('It is how plants make food.')).not.toBeInTheDocument();
    expect(screen.getByText(/Try one of these/)).toBeInTheDocument();
  });

  it('the Teacher page uses its own heading and examples', async () => {
    installSpeechSynthesis();
    mockFetch({ ...routes(reply('x')), 'GET /api/v1/auth/me': meRoute('TEACHER') });
    renderApp('/teacher', { token: 't' });
    expect(await screen.findByRole('heading', { name: 'Your teaching assistant' })).toBeInTheDocument();
    expect(screen.getByText(/five-question quiz on fractions/)).toBeInTheDocument();
  });
});

describe('speech helpers', () => {
  it('pickVoice prefers the exact language, then the base language', () => {
    const v = (lang: string, extra = {}) => ({ lang, name: lang, default: false, localService: true, voiceURI: lang, ...extra }) as SpeechSynthesisVoice;
    expect(pickVoice([v('fr-FR'), v('en-GB'), v('en-US')], 'en-US')?.lang).toBe('en-US');
    expect(pickVoice([v('fr-FR'), v('en-GB')], 'en-US')?.lang).toBe('en-GB');
    expect(pickVoice([], 'en-US')).toBeNull();
  });

  it('chunkText splits long replies into sentences', () => {
    expect(chunkText('One. Two? Three!')).toEqual(['One.', 'Two?', 'Three!']);
    const long = 'word '.repeat(100).trim();
    expect(chunkText(long).every((c) => c.length <= 220)).toBe(true);
  });
});
