let activeAudioEl: HTMLAudioElement | null = null;

export function stopAllSpeech(): void {
  if (activeAudioEl) {
    activeAudioEl.pause();
    activeAudioEl.currentTime = 0;
    activeAudioEl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export interface SpeakOptions {
  text: string;
  language?: string;
  voice?: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (errMessage: string) => void;
}

/**
 * Speaks text using server-side Gemini TTS (gemini-3.8-flash-lite-tts) with
 * graceful fallback to the browser's built-in SpeechSynthesis API.
 */
export async function speakWithFallback({
  text,
  language = 'hi-IN',
  voice = 'Kore',
  onStart,
  onEnd,
  onError,
}: SpeakOptions): Promise<void> {
  const safeText = text.trim();
  if (!safeText) {
    onEnd?.();
    return;
  }

  stopAllSpeech();

  try {
    const response = await fetch('/api/ai/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: safeText,
        language,
        voice,
      }),
    });

    if (!response.ok) {
      throw new Error('Server TTS unavailable');
    }

    const data = (await response.json()) as { audioBase64?: string; mimeType?: string };
    if (!data.audioBase64) throw new Error('Missing audio payload');

    const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
    activeAudioEl = audio;

    audio.onended = () => {
      activeAudioEl = null;
      onEnd?.();
    };
    audio.onerror = () => {
      activeAudioEl = null;
      onEnd?.();
    };

    onStart?.();
    await audio.play();
  } catch {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const utter = new SpeechSynthesisUtterance(safeText);
        utter.lang = language;
        utter.rate = 0.96;
        utter.onstart = () => onStart?.();
        utter.onend = () => onEnd?.();
        utter.onerror = () => onEnd?.();
        window.speechSynthesis.speak(utter);
      } catch {
        onError?.('Audio playback is unavailable in this browser.');
        onEnd?.();
      }
    } else {
      onError?.('Audio playback is unavailable in this browser.');
      onEnd?.();
    }
  }
}
