import type { AppPreferences, AspectRatio } from "../types";
import { ASPECT_RATIOS } from "./aspectRatio";

const STORAGE_KEY = "aviam:preferences:v1";

export const DEFAULT_PREFERENCES: AppPreferences = {
  timer: {
    initialDelaySec: 3,
    photoCount: 4,
    intervalSec: 2,
  },
  aspectRatio: "4:3",
  showGrid: true,
  soundEnabled: true,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function isAspectRatio(value: unknown): value is AspectRatio {
  return typeof value === "string" && (ASPECT_RATIOS as readonly string[]).includes(value);
}

export function loadPreferences(): AppPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;

    const initialDelaySec =
      typeof parsed.timer?.initialDelaySec === "number" &&
      Number.isFinite(parsed.timer.initialDelaySec)
        ? Math.round(clamp(parsed.timer.initialDelaySec, 0, 30))
        : DEFAULT_PREFERENCES.timer.initialDelaySec;

    const photoCount =
      typeof parsed.timer?.photoCount === "number" && Number.isFinite(parsed.timer.photoCount)
        ? Math.round(clamp(parsed.timer.photoCount, 1, 20))
        : DEFAULT_PREFERENCES.timer.photoCount;

    const intervalSec =
      typeof parsed.timer?.intervalSec === "number" && Number.isFinite(parsed.timer.intervalSec)
        ? Math.round(clamp(parsed.timer.intervalSec, 0.5, 15) * 2) / 2
        : DEFAULT_PREFERENCES.timer.intervalSec;

    return {
      timer: { initialDelaySec, photoCount, intervalSec },
      aspectRatio: isAspectRatio(parsed.aspectRatio)
        ? parsed.aspectRatio
        : DEFAULT_PREFERENCES.aspectRatio,
      showGrid:
        typeof parsed.showGrid === "boolean" ? parsed.showGrid : DEFAULT_PREFERENCES.showGrid,
      soundEnabled:
        typeof parsed.soundEnabled === "boolean"
          ? parsed.soundEnabled
          : DEFAULT_PREFERENCES.soundEnabled,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: AppPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
