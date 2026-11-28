import { useCallback, useEffect, useRef, useState } from 'react';

/** Picks the best voice for a BCP 47 language tag: exact match, then same base language, then the default. */
export function pickVoice(voices: SpeechSynthesisVoice[], lang: string): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const target = lang.toLowerCase();
  const base = target.split('-')[0];
  const norm = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace('_', '-');
  return (
    voices.find((v) => norm(v) === target && v.localService) ??
    voices.find((v) => norm(v) === target) ??
    voices.find((v) => norm(v).split('-')[0] === base && v.default) ??
    voices.find((v) => norm(v).split('-')[0] === base) ??
    voices.find((v) => v.default) ??
    null
  );
}

/**
 * Splits text into sentence-sized chunks. Chrome stops long utterances after about 15 seconds,
 * so each sentence is queued as its own utterance.
 */
export function chunkText(text: string, max = 220): string[] {
  const sentences = text.replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) ?? [];
  const chunks: string[] = [];
  for (const raw of sentences) {
    let s = raw.trim();
    while (s.length > max) {
      const cut = s.lastIndexOf(' ', max);
      const at = cut > 40 ? cut : max;
      chunks.push(s.slice(0, at).trim());
      s = s.slice(at).trim();
    }
    if (s) chunks.push(s);
  }
  return chunks;
}

export function useSpeechSynthesis(lang?: string) {
  const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
  const supported = synth !== null && typeof window.SpeechSynthesisUtterance !== 'undefined';
  const language = lang || (typeof navigator !== 'undefined' ? navigator.language : 'en-US');
  const [speaking, setSpeaking] = useState(false);
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const runRef = useRef(0);

  useEffect(() => {
    if (!synth) return;
    const update = () => setVoice(pickVoice(synth.getVoices(), language));
    update();
    synth.addEventListener?.('voiceschanged', update);
    return () => synth.removeEventListener?.('voiceschanged', update);
  }, [synth, language]);

  const cancel = useCallback(() => {
    runRef.current++;
    synth?.cancel();
    setSpeaking(false);
  }, [synth]);

  /** Speaks the text; onEnd runs once after the last chunk (not after cancel). */
  const speak = useCallback(
    (text: string, onEnd?: () => void) => {
      if (!synth || !supported) {
        onEnd?.();
        return;
      }
      synth.cancel();
      const run = ++runRef.current;
      const chunks = chunkText(text);
      if (chunks.length === 0) {
        onEnd?.();
        return;
      }
      setSpeaking(true);
      chunks.forEach((chunk, i) => {
        const u = new SpeechSynthesisUtterance(chunk);
        u.lang = voice?.lang ?? language;
        if (voice) u.voice = voice;
        if (i === chunks.length - 1) {
          const done = () => {
            if (runRef.current !== run) return;
            setSpeaking(false);
            onEnd?.();
          };
          u.onend = done;
          u.onerror = done;
        }
        synth.speak(u);
      });
    },
    [synth, supported, voice, language],
  );

  useEffect(() => () => synth?.cancel(), [synth]);

  return { supported, speaking, speak, cancel, voice };
}
