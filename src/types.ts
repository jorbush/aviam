export type AspectRatio = "4:3" | "1:1" | "16:9";

export type FacingMode = "user" | "environment";

export interface TimerConfig {
  initialDelaySec: number;
  photoCount: number;
  intervalSec: number;
}

export type TimerPhase = "idle" | "initial_countdown" | "capturing" | "interval_countdown";

export interface TimerSnapshot {
  phase: TimerPhase;
  remainingMs: number;
  totalPhaseMs: number;
  /** Number of shots completed (or currently being captured during `capturing`). */
  shotIndex: number;
  totalShots: number;
}

export interface CapturedPhoto {
  id: string;
  /** 1-based shot index within the session. */
  index: number;
  blob: Blob;
  url: string;
  width: number;
  height: number;
  capturedAt: number;
  aspectRatio: AspectRatio;
  kept: boolean;
}

export interface AppPreferences {
  timer: TimerConfig;
  aspectRatio: AspectRatio;
  showGrid: boolean;
  soundEnabled: boolean;
}
