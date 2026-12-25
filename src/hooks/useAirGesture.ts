import { useEffect, useRef, useState } from 'react';

export type AirGestureDirection = 'left' | 'right';
export type GestureSensitivity = 'low' | 'normal' | 'high';

interface UseAirGestureOptions {
  enabled: boolean;
  onSwipe: (direction: AirGestureDirection) => void;
  onFatalError?: (msg: string) => void;
}

const SENSITIVITY_CONFIG: Record<
  GestureSensitivity,
  { pixelDiff: number; minActivePixels: number; swipeDelta: number }
> = {
  low: { pixelDiff: 34, minActivePixels: 90, swipeDelta: 0.24 },
  normal: { pixelDiff: 26, minActivePixels: 55, swipeDelta: 0.17 },
  high: { pixelDiff: 20, minActivePixels: 34, swipeDelta: 0.12 },
};

const WIDTH = 80;
const HEIGHT = 60;
const COOLDOWN_MS = 950;

/**
 * Tracks left/right hand waves directly from the front camera using lightweight
 * mirrored optical motion-centroid analysis (runs 100% locally with zero CDN dependencies).
 */
export function useAirGesture({ enabled, onSwipe, onFatalError }: UseAirGestureOptions) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);
  const samplesRef = useRef<Array<{ t: number; x: number; energy: number }>>([]);
  const lastTriggerRef = useRef<number>(0);

  const onSwipeRef = useRef(onSwipe);
  const onFatalErrorRef = useRef(onFatalError);
  onSwipeRef.current = onSwipe;
  onFatalErrorRef.current = onFatalError;

  const [sensitivity, setSensitivity] = useState<GestureSensitivity>('normal');
  const sensitivityRef = useRef<GestureSensitivity>(sensitivity);
  sensitivityRef.current = sensitivity;

  const [isReady, setIsReady] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastDirection, setLastDirection] = useState<AirGestureDirection | null>(null);
  const [motionRatio, setMotionRatio] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setIsReady(false);
      setMotionRatio(0);
      prevFrameRef.current = null;
      samplesRef.current = [];
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      return;
    }

    let cancelled = false;
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    let lastProcessAt = 0;

    async function startCamera() {
      setErrorMessage(null);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        const msg = 'Front camera access is not supported in this browser.';
        setErrorMessage(msg);
        onFatalErrorRef.current?.(msg);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 320 },
            height: { ideal: 240 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setIsReady(true);

        const processFrame = (now: number) => {
          if (cancelled) return;
          rafRef.current = requestAnimationFrame(processFrame);

          // Sample at ~16fps to stay super lightweight on phones & Smart TVs
          if (now - lastProcessAt < 60) return;
          lastProcessAt = now;

          const video = videoRef.current;
          if (!video || !ctx || video.readyState < 2) return;

          // Mirror horizontally so user waving their hand LEFT moves centroid LEFT
          ctx.save();
          ctx.scale(-1, 1);
          ctx.drawImage(video, -WIDTH, 0, WIDTH, HEIGHT);
          ctx.restore();

          const img = ctx.getImageData(0, 0, WIDTH, HEIGHT).data;
          const prev = prevFrameRef.current;
          const currentGray = new Uint8ClampedArray(WIDTH * HEIGHT);

          const cfg = SENSITIVITY_CONFIG[sensitivityRef.current];
          let weightedX = 0;
          let activeCount = 0;

          for (let y = 0; y < HEIGHT; y++) {
            const rowOffset = y * WIDTH;
            for (let x = 0; x < WIDTH; x++) {
              const pIdx = rowOffset + x;
              const dIdx = pIdx * 4;
              const gray = (img[dIdx] * 3 + img[dIdx + 1] * 4 + img[dIdx + 2]) >> 3;
              currentGray[pIdx] = gray;

              if (prev) {
                const diff = Math.abs(gray - prev[pIdx]);
                if (diff > cfg.pixelDiff) {
                  weightedX += x;
                  activeCount += 1;
                }
              }
            }
          }

          prevFrameRef.current = currentGray;

          const ratio = Math.min(1, activeCount / (WIDTH * HEIGHT * 0.25));
          setMotionRatio(ratio);

          // Ignore tiny jitter or whole-room flicker (> 65% of frame changing at once)
          const totalPixels = WIDTH * HEIGHT;
          if (activeCount >= cfg.minActivePixels && activeCount < totalPixels * 0.65) {
            const centroidX = weightedX / activeCount / WIDTH; // 0 (left) .. 1 (right)
            const samples = samplesRef.current;
            samples.push({ t: now, x: centroidX, energy: activeCount });

            // Keep only the last 420ms of motion trail
            while (samples.length > 0 && now - samples[0].t > 420) {
              samples.shift();
            }

            if (samples.length >= 3 && now - lastTriggerRef.current > COOLDOWN_MS) {
              const start = samples[0];
              const end = samples[samples.length - 1];
              const dx = end.x - start.x;
              const dt = end.t - start.t;

              if (dt >= 90 && Math.abs(dx) >= cfg.swipeDelta) {
                const direction: AirGestureDirection = dx > 0 ? 'right' : 'left';
                lastTriggerRef.current = now;
                samplesRef.current = [];
                setLastDirection(direction);
                onSwipeRef.current(direction);
                window.setTimeout(() => {
                  setLastDirection((curr) => (curr === direction ? null : curr));
                }, 800);
              }
            }
          } else {
            // Clear stale trail when motion pauses
            samplesRef.current = samplesRef.current.filter((s) => now - s.t < 240);
          }
        };

        rafRef.current = requestAnimationFrame(processFrame);
      } catch {
        if (!cancelled) {
          const msg =
            'Camera permission was denied or no front camera is available. Allow camera access to use Air Gesture Control.';
          setErrorMessage(msg);
          onFatalErrorRef.current?.(msg);
        }
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      prevFrameRef.current = null;
      samplesRef.current = [];
    };
  }, [enabled]);

  return {
    videoRef,
    isReady,
    errorMessage,
    lastDirection,
    motionRatio,
    sensitivity,
    setSensitivity,
    clearError: () => setErrorMessage(null),
  };
}
