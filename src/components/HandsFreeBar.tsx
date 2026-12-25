import { ExternalLink, Mic, MicOff, PhoneCall, Square, X } from 'lucide-react';
import type { ExternalLaunchLink } from '../utils/voiceCommands';

interface HandsFreeBarProps {
  enabled: boolean;
  isListening: boolean;
  isProcessing: boolean;
  isSpeaking: boolean;
  awaitingFollowUp: boolean;
  requireWakeWord: boolean;
  liveTranscript: string;
  lastActionLabel: string | null;
  errorMessage: string | null;
  pendingLaunch: ExternalLaunchLink | null;
  onToggleWakeWord: () => void;
  onStopSpeaking: () => void;
  onDisable: () => void;
  onDismissLaunch: () => void;
  onClearError: () => void;
}

export function HandsFreeBar({
  enabled,
  isListening,
  isProcessing,
  isSpeaking,
  awaitingFollowUp,
  requireWakeWord,
  liveTranscript,
  lastActionLabel,
  errorMessage,
  pendingLaunch,
  onToggleWakeWord,
  onStopSpeaking,
  onDisable,
  onDismissLaunch,
  onClearError,
}: HandsFreeBarProps) {
  if (!enabled && !errorMessage && !pendingLaunch) return null;

  return (
    <div className="bg-slate-900 text-slate-50 border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          {enabled ? (
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                isSpeaking
                  ? 'bg-emerald-400'
                  : isProcessing
                  ? 'bg-amber-400'
                  : isListening
                  ? 'bg-blue-400 animate-pulse'
                  : 'bg-slate-500'
              }`}
              aria-hidden="true"
            />
          ) : (
            <MicOff className="w-4 h-4 text-slate-400 shrink-0" />
          )}

          <div className="min-w-0 truncate">
            {errorMessage ? (
              <span className="text-red-300">{errorMessage}</span>
            ) : isSpeaking ? (
              <span className="text-emerald-300 font-medium">Speaking reply...</span>
            ) : isProcessing ? (
              <span className="text-amber-300 font-medium">Understanding command...</span>
            ) : awaitingFollowUp ? (
              <span className="text-blue-300 font-medium">Listening for your command now...</span>
            ) : liveTranscript ? (
              <span className="text-white truncate">Heard: &ldquo;{liveTranscript}&rdquo;</span>
            ) : enabled ? (
              <span className="text-slate-200">
                {requireWakeWord
                  ? 'Hands-Free active · Say "Saathi" or "Hey Saathi" followed by your command'
                  : 'Hands-Free active · Listening directly for commands'}
              </span>
            ) : null}

            {lastActionLabel && !liveTranscript && !errorMessage && (
              <span className="text-slate-400 ml-2 hidden sm:inline">
                · Last: {lastActionLabel}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {pendingLaunch && (
            <div className="flex items-center gap-1.5">
              <a
                href={pendingLaunch.url}
                target={pendingLaunch.isPhoneCall ? undefined : '_blank'}
                rel={pendingLaunch.isPhoneCall ? undefined : 'noopener noreferrer'}
                onClick={onDismissLaunch}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors whitespace-nowrap"
              >
                {pendingLaunch.isPhoneCall ? (
                  <PhoneCall className="w-3.5 h-3.5" />
                ) : (
                  <ExternalLink className="w-3.5 h-3.5" />
                )}
                Open {pendingLaunch.name}
              </a>
              <button
                type="button"
                onClick={onDismissLaunch}
                aria-label="Dismiss launch link"
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {isSpeaking && (
            <button
              type="button"
              onClick={onStopSpeaking}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <Square className="w-3 h-3 fill-current" />
              Stop Audio
            </button>
          )}

          {enabled && (
            <>
              <button
                type="button"
                onClick={onToggleWakeWord}
                className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs text-slate-200 cursor-pointer whitespace-nowrap"
              >
                {requireWakeWord ? 'Wake Word: On' : 'Wake Word: Off'}
              </button>

              <button
                type="button"
                onClick={onDisable}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-red-700 hover:bg-red-600 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                <Mic className="w-3.5 h-3.5" />
                Turn Off
              </button>
            </>
          )}

          {!enabled && errorMessage && (
            <button
              type="button"
              onClick={onClearError}
              aria-label="Dismiss error"
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
