import { useCallback, useEffect, useRef, useState } from 'react';
import { extractWakeCommand } from '../utils/voiceCommands';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export type HandsFreeStatus =
  | 'off'
  | 'listening'
  | 'processing'
  | 'speaking'
  | 'error'
  | 'unsupported';

interface UseHandsFreeVoiceOptions {
  enabled: boolean;
  language: string;
  requireWakeWord: boolean;
  isBusy: boolean; // True while AI is thinking or TTS is speaking (prevents echo loops)
  onCommand: (commandText: string, rawTranscript: string) => void;
  onFatalError?: (message: string) => void;
}

export function useHandsFreeVoice({
  enabled,
  language,
  requireWakeWord,
  isBusy,
  onCommand,
  onFatalError,
}: UseHandsFreeVoiceOptions) {
  const [isSupported, setIsSupported] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [awaitingFollowUp, setAwaitingFollowUp] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const restartTimeoutRef = useRef<number | null>(null);
  const followUpTimeoutRef = useRef<number | null>(null);
  const fatalStoppedRef = useRef(false);

  const enabledRef = useRef(enabled);
  const isBusyRef = useRef(isBusy);
  const requireWakeWordRef = useRef(requireWakeWord);
  const awaitingFollowUpRef = useRef(awaitingFollowUp);
  const onCommandRef = useRef(onCommand);
  const onFatalErrorRef = useRef(onFatalError);

  enabledRef.current = enabled;
  isBusyRef.current = isBusy;
  requireWakeWordRef.current = requireWakeWord;
  awaitingFollowUpRef.current = awaitingFollowUp;
  onCommandRef.current = onCommand;
  onFatalErrorRef.current = onFatalError;

  const clearTimers = useCallback(() => {
    if (restartTimeoutRef.current) {
      window.clearTimeout(restartTimeoutRef.current);
      restartTimeoutRef.current = null;
    }
    if (followUpTimeoutRef.current) {
      window.clearTimeout(followUpTimeoutRef.current);
      followUpTimeoutRef.current = null;
    }
  }, []);

  const stopRecognition = useCallback(() => {
    if (restartTimeoutRef.current) {
      window.clearTimeout(restartTimeoutRef.current);
      restartTimeoutRef.current = null;
    }
    if (recognitionRef.current) {
      const inst = recognitionRef.current;
      inst.onresult = null;
      inst.onerror = null;
      inst.onend = null;
      inst.onstart = null;
      try {
        inst.stop();
      } catch {
        // Ignore stop errors if already stopped
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const startRecognition = useCallback(() => {
    if (!enabledRef.current || isBusyRef.current || fatalStoppedRef.current) return;

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setIsSupported(false);
      setErrorMessage(
        'Continuous voice listening is not supported in this browser. Please use Chrome, Edge, or tap the mic button inside AI Chat.',
      );
      onFatalErrorRef.current?.(
        'Continuous voice listening is not supported in this browser.',
      );
      return;
    }

    stopRecognition();

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    // Map auto -> hi-IN so Hindi, Hinglish, and English phrases all transcribe cleanly
    recognition.lang = language === 'auto' ? 'hi-IN' : language;

    recognition.onstart = () => {
      setIsListening(true);
      setErrorMessage(null);
    };

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = (result[0]?.transcript || '').trim();
        if (!transcript) continue;

        if (!result.isFinal) {
          interim = transcript;
          continue;
        }

        // Finalized utterance
        setLiveTranscript('');

        if (isBusyRef.current) continue;

        const wakeExtracted = extractWakeCommand(transcript);

        if (!requireWakeWordRef.current) {
          const clean = wakeExtracted !== null ? wakeExtracted : transcript;
          if (clean.length > 0) {
            onCommandRef.current(clean, transcript);
          }
          continue;
        }

        // If user just said "Saathi" alone, open a 10-second follow-up window
        if (wakeExtracted !== null) {
          if (wakeExtracted.length === 0) {
            setAwaitingFollowUp(true);
            if (followUpTimeoutRef.current) window.clearTimeout(followUpTimeoutRef.current);
            followUpTimeoutRef.current = window.setTimeout(() => {
              setAwaitingFollowUp(false);
            }, 10000);
          } else {
            setAwaitingFollowUp(false);
            if (followUpTimeoutRef.current) window.clearTimeout(followUpTimeoutRef.current);
            onCommandRef.current(wakeExtracted, transcript);
          }
          continue;
        }

        if (awaitingFollowUpRef.current && transcript.length > 0) {
          setAwaitingFollowUp(false);
          if (followUpTimeoutRef.current) window.clearTimeout(followUpTimeoutRef.current);
          onCommandRef.current(transcript, transcript);
        }
      }

      if (interim) {
        setLiveTranscript(interim);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        fatalStoppedRef.current = true;
        setErrorMessage(
          'Microphone permission was denied. Please allow microphone access in your browser to use Hands-Free Mode.',
        );
        setIsListening(false);
        onFatalErrorRef.current?.('Microphone permission denied.');
        return;
      }
      if (event.error === 'audio-capture') {
        fatalStoppedRef.current = true;
        setErrorMessage('No microphone detected on this device.');
        setIsListening(false);
        onFatalErrorRef.current?.('No microphone detected.');
        return;
      }
      // Transient errors (no-speech, aborted, network) are safely retried via onend
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
      if (enabledRef.current && !isBusyRef.current && !fatalStoppedRef.current) {
        restartTimeoutRef.current = window.setTimeout(() => {
          startRecognition();
        }, 350);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      restartTimeoutRef.current = window.setTimeout(() => {
        if (enabledRef.current && !isBusyRef.current && !fatalStoppedRef.current) {
          startRecognition();
        }
      }, 600);
    }
  }, [language, stopRecognition]);

  useEffect(() => {
    setIsSupported(Boolean(getSpeechRecognitionCtor()));
  }, []);

  useEffect(() => {
    if (!enabled) {
      fatalStoppedRef.current = false;
      setErrorMessage(null);
      setLiveTranscript('');
      setAwaitingFollowUp(false);
      clearTimers();
      stopRecognition();
      return;
    }

    if (isBusy) {
      stopRecognition();
      return;
    }

    fatalStoppedRef.current = false;
    startRecognition();

    return () => {
      clearTimers();
      stopRecognition();
    };
  }, [enabled, isBusy, language, startRecognition, stopRecognition, clearTimers]);

  return {
    isSupported,
    isListening,
    liveTranscript,
    awaitingFollowUp,
    errorMessage,
    clearError: () => setErrorMessage(null),
  };
}
