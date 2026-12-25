import { ChevronLeft, ChevronRight, Hand, X } from 'lucide-react';
import type { RefObject } from 'react';
import type { AirGestureDirection, GestureSensitivity } from '../hooks/useAirGesture';

interface AirGestureOverlayProps {
  enabled: boolean;
  isReady: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
  lastDirection: AirGestureDirection | null;
  motionRatio: number;
  sensitivity: GestureSensitivity;
  errorMessage: string | null;
  onChangeSensitivity: (level: GestureSensitivity) => void;
  onClose: () => void;
  onClearError: () => void;
}

const NEXT_SENSITIVITY: Record<GestureSensitivity, GestureSensitivity> = {
  low: 'normal',
  normal: 'high',
  high: 'low',
};

export function AirGestureOverlay({
  enabled,
  isReady,
  videoRef,
  lastDirection,
  motionRatio,
  sensitivity,
  errorMessage,
  onChangeSensitivity,
  onClose,
  onClearError,
}: AirGestureOverlayProps) {
  if (!enabled && !errorMessage) return null;

  if (!enabled && errorMessage) {
    return (
      <div className="fixed bottom-16 md:bottom-5 right-4 z-40 max-w-xs rounded-2xl border border-red-200 dark:border-red-900 bg-white dark:bg-slate-900 shadow-lg p-3.5 flex items-start gap-2.5 text-xs text-red-800 dark:text-red-300">
        <Hand className="w-4 h-4 shrink-0 mt-0.5" />
        <p className="flex-1 leading-relaxed">{errorMessage}</p>
        <button
          type="button"
          onClick={onClearError}
          aria-label="Dismiss gesture error"
          className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-16 md:bottom-5 right-4 z-40 w-[196px] rounded-2xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-950 text-white shadow-xl">
      <div className="relative h-[126px] bg-slate-900 overflow-hidden">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover -scale-x-100"
        />

        {!isReady && !errorMessage && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/90 text-xs text-slate-300 gap-1">
            <Hand className="w-5 h-5" />
            <span>Starting camera...</span>
          </div>
        )}

        {lastDirection && (
          <div className="absolute inset-0 bg-blue-700/65 flex items-center justify-center gap-1 font-display font-bold text-sm">
            {lastDirection === 'left' ? (
              <>
                <ChevronLeft className="w-6 h-6" />
                <span>Previous Tab</span>
              </>
            ) : (
              <>
                <span>Next Tab</span>
                <ChevronRight className="w-6 h-6" />
              </>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Turn off Air Gesture Control"
          className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-slate-950/75 hover:bg-red-700 text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Motion progress hairline */}
      <div className="h-1 bg-slate-800">
        <div
          className="h-full bg-blue-500 transition-[width] duration-75"
          style={{ width: `${Math.round(motionRatio * 100)}%` }}
        />
      </div>

      <div className="px-2.5 py-2 flex items-center justify-between gap-2 text-[11px]">
        <span className="text-slate-300 truncate">Wave left / right</span>
        <button
          type="button"
          onClick={() => onChangeSensitivity(NEXT_SENSITIVITY[sensitivity])}
          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 capitalize cursor-pointer shrink-0"
          title="Adjust wave sensitivity"
        >
          {sensitivity}
        </button>
      </div>
    </div>
  );
}
