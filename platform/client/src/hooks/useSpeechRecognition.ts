import { useCallback, useEffect, useRef, useState } from 'react';

/* Minimal Web Speech API typings (not part of TypeScript's DOM lib). */
interface SpeechAlternative {
  transcript: string;
}
interface SpeechResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechAlternative;
}
interface SpeechResultList {
  readonly length: number;
  [index: number]: SpeechResult;
}
export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechResultList;
}
export interface SpeechRecognitionErrorEventLike {
  error: string;
}
export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function getSpeechRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** permission: mic blocked; no-speech: nothing heard; no-mic: no device; network/other: service problem. */
export type RecognitionError = 'permission' | 'no-speech' | 'no-mic' | 'network' | 'other';

function mapError(code: string): RecognitionError | null {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'permission';
    case 'no-speech':
      return 'no-speech';
    case 'audio-capture':
      return 'no-mic';
    case 'network':
      return 'network';
    case 'aborted':
      return null; // we called abort() ourselves
    default:
      return 'other';
  }
}

interface Options {
  lang?: string;
  /** Called once with the final transcript when the user stops speaking. */
  onFinal: (transcript: string) => void;
  onError?: (error: RecognitionError) => void;
}

export function useSpeechRecognition({ lang, onFinal, onError }: Options) {
  const supported = getSpeechRecognition() !== null;
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onFinalRef = useRef(onFinal);
  const onErrorRef = useRef(onError);
  onFinalRef.current = onFinal;
  onErrorRef.current = onError;

  const start = useCallback(() => {
    const Ctor = getSpeechRecognition();
    if (!Ctor || recognitionRef.current) return;

    const rec = new Ctor();
    rec.lang = lang || (typeof navigator !== 'undefined' ? navigator.language : 'en-US');
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    let finalText = '';
    let errored = false;

    rec.onresult = (e) => {
      let interimText = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i];
        const text = result[0]?.transcript ?? '';
        if (result.isFinal) finalText += text;
        else interimText += text;
      }
      setInterim((finalText + interimText).trim());
    };
    rec.onerror = (e) => {
      const mapped = mapError(e.error);
      if (mapped) {
        errored = true;
        onErrorRef.current?.(mapped);
      }
    };
    rec.onend = () => {
      recognitionRef.current = null;
      setListening(false);
      setInterim('');
      const text = finalText.trim();
      if (text) onFinalRef.current(text);
      else if (!errored) onErrorRef.current?.('no-speech');
    };

    recognitionRef.current = rec;
    setInterim('');
    setListening(true);
    try {
      rec.start();
    } catch {
      recognitionRef.current = null;
      setListening(false);
      onErrorRef.current?.('other');
    }
  }, [lang]);

  /** Stop listening and deliver whatever was heard. */
  const stop = useCallback(() => {
    recognitionRef.current?.stop();
  }, []);

  /** Stop listening and discard the result. */
  const abort = useCallback(() => {
    const rec = recognitionRef.current;
    if (!rec) return;
    rec.onend = null;
    rec.onresult = null;
    rec.onerror = null;
    recognitionRef.current = null;
    rec.abort();
    setListening(false);
    setInterim('');
  }, []);

  useEffect(() => abort, [abort]);

  return { supported, listening, interim, start, stop, abort };
}
