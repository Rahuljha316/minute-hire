import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import type { Conversation, ConversationDetail, InputMode, Paged, SendMessageResponse } from '../api/types';
import { useSpeechRecognition, type RecognitionError } from '../hooks/useSpeechRecognition';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import { AlertIcon, CloseIcon, MenuIcon, MicIcon, PlusIcon, RefreshIcon, SendIcon, StopIcon, VolumeOffIcon } from './Icons';

export type Phase = 'idle' | 'listening' | 'thinking' | 'speaking';

export interface VoiceChatConfig {
  heading: string;
  subheading: string;
  examples: string[];
  placeholder: string;
}

interface ChatMessage {
  id: string;
  sender: 'USER' | 'ASSISTANT';
  content: string;
  inputMode: InputMode;
}

interface Notice {
  tone: 'error' | 'warn';
  title: string;
  text: string;
  retry?: { text: string; inputMode: InputMode };
}

const PHASE_LABEL: Record<Phase, string> = {
  idle: 'Ready',
  listening: 'Listening…',
  thinking: 'Thinking…',
  speaking: 'Speaking…',
};

const MIC_HINT: Record<Phase, string> = {
  idle: 'Start conversation',
  listening: "Tap when you're done",
  thinking: 'Getting a reply…',
  speaking: 'Tap to talk again',
};

export const RECOGNITION_MESSAGES: Record<RecognitionError, Omit<Notice, 'tone'>> = {
  permission: {
    title: 'Microphone access is blocked',
    text: 'Click the microphone or lock icon in the address bar, set Microphone to "Allow", then reload the page. You can type your message below meanwhile.',
  },
  'no-speech': {
    title: "I didn't hear anything",
    text: 'Check that your microphone is on and not muted, then tap the mic and speak. Or type your message below.',
  },
  'no-mic': {
    title: 'No microphone found',
    text: 'Connect a microphone and try again, or type your message below.',
  },
  network: {
    title: 'Speech recognition is unavailable',
    text: "The browser's speech service could not be reached. Check your connection, or type your message below.",
  },
  other: {
    title: 'Voice input stopped',
    text: 'Something went wrong with voice input. Try again, or type your message below.',
  },
};

function noticeFor(err: unknown, retry: Notice['retry']): Notice {
  if (err instanceof ApiError) {
    if (err.status === 502) {
      return { tone: 'error', title: 'The AI service is busy', text: 'It did not answer this time. Your message was saved; try again in a moment.', retry };
    }
    if (err.status === 429) {
      return { tone: 'warn', title: 'Please wait a moment', text: "You're sending messages quickly. Wait a few seconds, then try again." };
    }
    if (err.status === 0) return { tone: 'error', title: 'Connection problem', text: err.message, retry };
    return { tone: 'error', title: 'Message not sent', text: err.message, retry };
  }
  return { tone: 'error', title: 'Message not sent', text: 'Something went wrong. Please try again.', retry };
}

function shortDate(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  return d.toDateString() === today.toDateString()
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

let tempId = 0;

export function VoiceChat({ config }: { config: VoiceChatConfig }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [listState, setListState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [input, setInput] = useState('');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [speakReplies, setSpeakReplies] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeIdRef = useRef<string | null>(null);
  activeIdRef.current = activeId;
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const tts = useSpeechSynthesis();

  const loadConversations = useCallback(async () => {
    try {
      const res = await api<Paged<Conversation>>('/ai/conversations', { query: { limit: 50 } });
      setConversations(res.data);
      setListState('ready');
    } catch {
      setListState('error');
    }
  }, []);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, phase]);

  const send = useCallback(
    async (text: string, inputMode: InputMode, { isRetry = false } = {}) => {
      const content = text.trim();
      if (!content) return;
      setNotice(null);
      setPhase('thinking');
      if (!isRetry) {
        setMessages((m) => [...m, { id: `local-${++tempId}`, sender: 'USER', content, inputMode }]);
      }
      try {
        let id = activeIdRef.current;
        if (!id) {
          const created = await api<{ data: Conversation }>('/ai/conversations', { method: 'POST', body: {} });
          id = created.data.id;
          activeIdRef.current = id;
          setActiveId(id);
        }
        const res = await api<SendMessageResponse>(`/ai/conversations/${id}/messages`, {
          method: 'POST',
          body: { text: content, inputMode },
        });
        setMessages((m) => [...m, { id: res.message.id, sender: 'ASSISTANT', content: res.reply, inputMode }]);
        void loadConversations();
        if (speakReplies && tts.supported) {
          setPhase('speaking');
          tts.speak(res.reply, () => setPhase('idle'));
        } else {
          setPhase('idle');
        }
      } catch (err) {
        setPhase('idle');
        setNotice(noticeFor(err, { text: content, inputMode }));
        void loadConversations();
      }
    },
    [loadConversations, speakReplies, tts],
  );

  const recognition = useSpeechRecognition({
    onFinal: (transcript) => void send(transcript, 'VOICE'),
    onError: (error) => {
      setPhase('idle');
      setNotice({ tone: error === 'no-speech' ? 'warn' : 'error', ...RECOGNITION_MESSAGES[error] });
    },
  });

  const onMic = () => {
    if (phase === 'thinking') return;
    if (phase === 'listening') {
      recognition.stop();
      return;
    }
    if (phase === 'speaking') tts.cancel();
    setNotice(null);
    setPhase('listening');
    recognition.start();
  };

  const stopSpeaking = () => {
    tts.cancel();
    setPhase('idle');
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || phase === 'thinking') return;
    if (phase === 'listening') recognition.abort();
    if (phase === 'speaking') tts.cancel();
    setInput('');
    void send(text, 'TEXT');
  };

  const resetVoice = () => {
    recognition.abort();
    tts.cancel();
    setPhase('idle');
    setNotice(null);
  };

  const newConversation = () => {
    resetVoice();
    setActiveId(null);
    activeIdRef.current = null;
    setMessages([]);
    setSidebarOpen(false);
    inputRef.current?.focus();
  };

  const openConversation = async (id: string) => {
    resetVoice();
    setSidebarOpen(false);
    setActiveId(id);
    activeIdRef.current = id;
    setLoadingConversation(true);
    try {
      const res = await api<{ data: ConversationDetail }>(`/ai/conversations/${id}`);
      if (activeIdRef.current !== id) return;
      setMessages(res.data.messages.map((m) => ({ id: m.id, sender: m.sender, content: m.content, inputMode: m.inputMode })));
    } catch (err) {
      setMessages([]);
      setNotice({ tone: 'error', title: 'Could not open the conversation', text: err instanceof ApiError ? err.message : 'Please try again.' });
    } finally {
      setLoadingConversation(false);
    }
  };

  const busy = phase === 'thinking';
  const micDisabled = !recognition.supported || busy;

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 p-4">
        <h2 className="text-sm font-semibold text-ink">Conversations</h2>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="btn-secondary h-8 w-8 lg:hidden"
          aria-label="Close conversation list"
        >
          <CloseIcon width={16} height={16} />
        </button>
      </div>
      <div className="px-4 pb-3">
        <button type="button" onClick={newConversation} className="btn-primary h-10 w-full text-sm">
          <PlusIcon width={16} height={16} /> New conversation
        </button>
      </div>
      <nav aria-label="Conversation history" className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {listState === 'loading' && <p className="px-2 py-3 text-sm text-muted">Loading…</p>}
        {listState === 'error' && (
          <div className="px-2 py-3 text-sm text-muted">
            Could not load your conversations.{' '}
            <button type="button" className="font-medium text-brand underline" onClick={() => void loadConversations()}>
              Try again
            </button>
          </div>
        )}
        {listState === 'ready' && conversations.length === 0 && (
          <p className="px-2 py-3 text-sm text-muted">No conversations yet. Your history will appear here.</p>
        )}
        <ul className="space-y-1">
          {conversations.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => void openConversation(c.id)}
                aria-current={c.id === activeId ? 'true' : undefined}
                className={`w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                  c.id === activeId ? 'bg-brand-soft text-brand-strong' : 'text-ink hover:bg-canvas'
                }`}
              >
                <span className="block truncate font-medium">{c.title}</span>
                <span className="block text-xs text-muted">{shortDate(c.updatedAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );

  return (
    <div className="mx-auto flex h-[calc(100dvh-3.5rem)] w-full max-w-7xl min-h-0 border-line xl:border-x">
      {/* Sidebar: static on large screens, a drawer on small ones. */}
      <aside className="hidden w-72 shrink-0 border-r border-line bg-surface lg:block">{sidebar}</aside>
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Conversations">
          <button type="button" className="absolute inset-0 bg-ink/40" aria-label="Close conversation list" onClick={() => setSidebarOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[85%] max-w-xs bg-surface shadow-xl">{sidebar}</div>
        </div>
      )}

      <section className="flex min-w-0 flex-1 flex-col" aria-labelledby="chat-heading">
        <div className="flex items-start gap-3 border-b border-line bg-surface px-4 py-3">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="btn-secondary h-9 shrink-0 px-2.5 text-sm lg:hidden"
            aria-label="Open conversation list"
          >
            <MenuIcon width={18} height={18} /> <span className="hidden sm:inline">History</span>
          </button>
          <div className="min-w-0">
            <h1 id="chat-heading" className="text-lg font-semibold leading-tight">
              {config.heading}
            </h1>
            <p className="text-sm text-muted">{config.subheading}</p>
          </div>
        </div>

        {!recognition.supported && (
          <div className="flex items-start gap-2 border-b border-line bg-warn-soft px-4 py-2.5 text-sm text-warn" role="note">
            <AlertIcon width={18} height={18} className="mt-0.5 shrink-0" />
            <span>
              <strong className="font-semibold">Voice works best in Chrome or Edge.</strong> You can still type your messages below.
            </span>
          </div>
        )}

        <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-6" aria-live="polite" aria-busy={loadingConversation}>
          {loadingConversation ? (
            <p className="text-center text-sm text-muted">Loading conversation…</p>
          ) : messages.length === 0 ? (
            <div className="mx-auto max-w-xl text-center">
              <p className="text-sm text-muted">Tap the mic and speak, or type below. Try one of these:</p>
              <ul className="mt-4 grid gap-2 sm:grid-cols-1">
                {config.examples.map((ex) => (
                  <li key={ex}>
                    <button
                      type="button"
                      onClick={() => {
                        setInput(ex);
                        inputRef.current?.focus();
                      }}
                      className="w-full rounded-lg border border-line bg-surface px-4 py-3 text-left text-sm text-ink transition-colors hover:border-brand hover:bg-brand-soft"
                    >
                      “{ex}”
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <ol className="mx-auto flex max-w-3xl flex-col gap-3">
              {messages.map((m) => (
                <li key={m.id} className={`flex ${m.sender === 'USER' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[0.9375rem] leading-relaxed whitespace-pre-wrap ${
                      m.sender === 'USER' ? 'rounded-br-md bg-brand text-white' : 'rounded-bl-md border border-line bg-surface text-ink'
                    }`}
                  >
                    <span className="sr-only">{m.sender === 'USER' ? 'You' : 'Assistant'}: </span>
                    {m.content}
                    {m.sender === 'USER' && m.inputMode === 'VOICE' && (
                      <span className="mt-1 block text-right text-[0.6875rem] text-white/75">
                        <MicIcon width={11} height={11} className="mr-1 inline align-[-1px]" />
                        voice
                      </span>
                    )}
                  </div>
                </li>
              ))}
              {phase === 'thinking' && (
                <li className="flex justify-start">
                  <div className="rounded-2xl rounded-bl-md border border-line bg-surface px-4 py-3 text-sm text-muted">Thinking…</div>
                </li>
              )}
            </ol>
          )}
        </div>

        <div className="border-t border-line bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-3xl space-y-3">
            {notice && (
              <div
                role="alert"
                className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 text-sm ${
                  notice.tone === 'error' ? 'border-danger/30 bg-danger-soft text-danger' : 'border-warn/30 bg-warn-soft text-warn'
                }`}
              >
                <AlertIcon width={18} height={18} className="mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{notice.title}</p>
                  <p>{notice.text}</p>
                </div>
                {notice.retry && (
                  <button
                    type="button"
                    className="btn-secondary h-8 shrink-0 px-3 text-sm"
                    onClick={() => void send(notice.retry!.text, notice.retry!.inputMode, { isRetry: true })}
                  >
                    <RefreshIcon width={14} height={14} /> Retry
                  </button>
                )}
                <button type="button" className="shrink-0 p-1 opacity-70 hover:opacity-100" aria-label="Dismiss message" onClick={() => setNotice(null)}>
                  <CloseIcon width={14} height={14} />
                </button>
              </div>
            )}

            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                {phase === 'listening' && (
                  <span className="absolute inset-0 rounded-full bg-brand/30 motion-safe:animate-ping" aria-hidden="true" />
                )}
                <button
                  type="button"
                  onClick={onMic}
                  disabled={micDisabled}
                  aria-label={phase === 'listening' ? 'Stop listening and send' : phase === 'speaking' ? 'Interrupt and speak' : 'Start conversation'}
                  aria-pressed={phase === 'listening'}
                  data-phase={phase}
                  className={`relative grid h-16 w-16 place-items-center rounded-full text-white shadow-md transition-colors sm:h-20 sm:w-20 disabled:cursor-not-allowed disabled:opacity-50 ${
                    phase === 'listening' ? 'bg-danger hover:bg-danger/90' : 'bg-brand hover:bg-brand-strong'
                  }`}
                >
                  {phase === 'listening' ? <StopIcon width={26} height={26} /> : <MicIcon width={28} height={28} />}
                </button>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink" aria-live="polite" data-testid="voice-state">
                  {PHASE_LABEL[phase]}
                </p>
                <p className="text-xs text-muted">{recognition.supported ? MIC_HINT[phase] : 'Voice input is not available in this browser'}</p>
                {phase === 'listening' && (
                  <p className="mt-1 line-clamp-2 text-sm text-ink italic" data-testid="interim-transcript">
                    {recognition.interim || 'Speak now…'}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                {phase === 'speaking' && (
                  <button type="button" onClick={stopSpeaking} className="btn-secondary h-9 px-3 text-sm">
                    <VolumeOffIcon width={16} height={16} /> Stop speaking
                  </button>
                )}
                {tts.supported && (
                  <label className="flex items-center gap-1.5 text-xs text-muted">
                    <input
                      type="checkbox"
                      checked={speakReplies}
                      onChange={(e) => setSpeakReplies(e.target.checked)}
                      className="h-4 w-4 accent-brand"
                    />
                    Read replies aloud
                  </label>
                )}
              </div>
            </div>

            <form onSubmit={onSubmit} className="flex items-end gap-2">
              <label htmlFor="chat-input" className="sr-only">
                Type a message
              </label>
              <textarea
                id="chat-input"
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
                rows={1}
                maxLength={2000}
                placeholder={config.placeholder}
                className="field max-h-32 min-h-11 resize-none"
              />
              <button type="submit" className="btn-primary h-11 shrink-0 px-4 text-sm" disabled={busy || !input.trim()}>
                <SendIcon width={16} height={16} />
                <span className="sr-only sm:not-sr-only">Send</span>
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
