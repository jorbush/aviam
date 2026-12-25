import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import type { TimerConfig, TimerSnapshot } from "../types";

type ActiveMetric = "delay" | "photos" | "interval" | null;

interface TimerConfigBarProps {
  config: TimerConfig;
  snapshot: TimerSnapshot;
  isRunning: boolean;
  onChange: (next: TimerConfig) => void;
}

const DELAY_PRESETS = [0, 3, 5, 10];
const PHOTO_PRESETS = [1, 2, 3, 4, 6, 8];
const INTERVAL_PRESETS = [0.5, 1, 2, 3, 5];

function formatSeconds(sec: number): string {
  if (sec === 0) return "0s";
  return Number.isInteger(sec) ? `${sec}s` : `${sec.toFixed(1)}s`;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function TimerConfigBar({ config, snapshot, isRunning, onChange }: TimerConfigBarProps) {
  const [activeMetric, setActiveMetric] = useState<ActiveMetric>(null);

  const openMetric: ActiveMetric = isRunning ? null : activeMetric;

  const toggleMetric = (metric: Exclude<ActiveMetric, null>) => {
    if (isRunning) return;
    if (metric === "interval" && config.photoCount <= 1) return;
    setActiveMetric((prev) => (prev === metric ? null : metric));
  };

  const updateDelay = (nextDelay: number) => {
    const clamped = Math.max(0, Math.min(30, Math.round(nextDelay)));
    onChange({ ...config, initialDelaySec: clamped });
  };

  const updatePhotoCount = (nextCount: number) => {
    const clamped = Math.max(1, Math.min(20, Math.round(nextCount)));
    onChange({ ...config, photoCount: clamped });
    if (clamped <= 1 && activeMetric === "interval") {
      setActiveMetric(null);
    }
  };

  const updateInterval = (nextInterval: number) => {
    const clamped = Math.max(0.5, Math.min(15, Math.round(nextInterval * 2) / 2));
    onChange({ ...config, intervalSec: clamped });
  };

  if (isRunning) {
    const progressRatio =
      snapshot.totalPhaseMs > 0
        ? Math.min(
            1,
            Math.max(0, (snapshot.totalPhaseMs - snapshot.remainingMs) / snapshot.totalPhaseMs),
          )
        : 1;

    return (
      <div className="mx-auto w-full max-w-md px-4 pt-3 pb-1">
        <div className="rounded-xl border border-hairline bg-obsidian px-4 py-3">
          <div className="mb-2 flex items-center justify-between font-mono text-xs leading-4 tabular-nums">
            <span className="text-secondary">
              {snapshot.phase === "initial_countdown"
                ? "Initial delay"
                : snapshot.phase === "capturing"
                  ? `Capturing ${pad2(snapshot.shotIndex)} / ${pad2(snapshot.totalShots)}`
                  : `Next frame ${pad2(snapshot.shotIndex + 1)} / ${pad2(snapshot.totalShots)}`}
            </span>
            <span className="text-amber">
              {snapshot.remainingMs > 0
                ? `${(snapshot.remainingMs / 1000).toFixed(1)}s`
                : "Capture"}
            </span>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-surface-elevated">
            <div
              className="h-full w-full origin-left bg-amber transition-transform duration-150 ease-[var(--ease-camera)]"
              style={{ transform: `scaleX(${progressRatio})` }}
            />
          </div>
        </div>
      </div>
    );
  }

  const stepperBtn =
    "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-hairline bg-surface text-secondary transition-colors duration-150 ease-[var(--ease-camera)] hover:bg-surface-elevated hover:text-bone disabled:pointer-events-none disabled:opacity-35";

  return (
    <div className="relative mx-auto w-full max-w-md px-4 pt-3 pb-1">
      {/* Expandable preset + fine-stepper drawer */}
      {openMetric !== null && (
        <div
          role="dialog"
          aria-label={`Configure ${openMetric}`}
          className="animate-popover-enter mb-2 rounded-2xl border border-hairline-strong bg-surface-elevated p-3"
        >
          {openMetric === "delay" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs leading-4 text-secondary">Initial delay</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateDelay(config.initialDelaySec - 1)}
                    disabled={config.initialDelaySec <= 0}
                    aria-label="Decrease initial delay"
                    className={stepperBtn}
                  >
                    <Minus size={16} strokeWidth={1.5} />
                  </button>
                  <span className="min-w-12 text-center font-mono text-xs font-medium text-amber tabular-nums">
                    {formatSeconds(config.initialDelaySec)}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateDelay(config.initialDelaySec + 1)}
                    disabled={config.initialDelaySec >= 30}
                    aria-label="Increase initial delay"
                    className={stepperBtn}
                  >
                    <Plus size={16} strokeWidth={1.5} />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {DELAY_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => updateDelay(preset)}
                    className={`h-8 rounded-lg font-mono text-xs font-medium tabular-nums transition-colors duration-150 ease-[var(--ease-camera)] ${
                      config.initialDelaySec === preset
                        ? "bg-amber text-obsidian"
                        : "border border-hairline bg-surface text-secondary hover:text-bone"
                    }`}
                  >
                    {formatSeconds(preset)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {openMetric === "photos" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs leading-4 text-secondary">Photo count</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updatePhotoCount(config.photoCount - 1)}
                    disabled={config.photoCount <= 1}
                    aria-label="Decrease photo count"
                    className={stepperBtn}
                  >
                    <Minus size={16} strokeWidth={1.5} />
                  </button>
                  <span className="min-w-12 text-center font-mono text-xs font-medium text-amber tabular-nums">
                    {config.photoCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => updatePhotoCount(config.photoCount + 1)}
                    disabled={config.photoCount >= 20}
                    aria-label="Increase photo count"
                    className={stepperBtn}
                  >
                    <Plus size={16} strokeWidth={1.5} />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-6 gap-2">
                {PHOTO_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => updatePhotoCount(preset)}
                    className={`h-8 rounded-lg font-mono text-xs font-medium tabular-nums transition-colors duration-150 ease-[var(--ease-camera)] ${
                      config.photoCount === preset
                        ? "bg-amber text-obsidian"
                        : "border border-hairline bg-surface text-secondary hover:text-bone"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          )}

          {openMetric === "interval" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs leading-4 text-secondary">Interval between shots</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateInterval(config.intervalSec - 0.5)}
                    disabled={config.intervalSec <= 0.5}
                    aria-label="Decrease interval"
                    className={stepperBtn}
                  >
                    <Minus size={16} strokeWidth={1.5} />
                  </button>
                  <span className="min-w-12 text-center font-mono text-xs font-medium text-amber tabular-nums">
                    {formatSeconds(config.intervalSec)}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateInterval(config.intervalSec + 0.5)}
                    disabled={config.intervalSec >= 15}
                    aria-label="Increase interval"
                    className={stepperBtn}
                  >
                    <Plus size={16} strokeWidth={1.5} />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {INTERVAL_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => updateInterval(preset)}
                    className={`h-8 rounded-lg font-mono text-xs font-medium tabular-nums transition-colors duration-150 ease-[var(--ease-camera)] ${
                      config.intervalSec === preset
                        ? "bg-amber text-obsidian"
                        : "border border-hairline bg-surface text-secondary hover:text-bone"
                    }`}
                  >
                    {formatSeconds(preset)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3-column timer readout deck */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => toggleMetric("delay")}
          aria-expanded={openMetric === "delay"}
          className={`flex flex-col items-center rounded-xl border px-3 py-2 transition-colors duration-150 ease-[var(--ease-camera)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber ${
            openMetric === "delay"
              ? "border-amber/60 bg-surface-elevated shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
              : "border-hairline bg-obsidian hover:bg-surface-elevated"
          }`}
        >
          <span className="text-xs leading-4 text-muted">Delay</span>
          <span
            className={`mt-1 font-mono text-sm leading-5 font-medium tabular-nums ${
              openMetric === "delay" ? "text-amber" : "text-bone"
            }`}
          >
            {formatSeconds(config.initialDelaySec)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => toggleMetric("photos")}
          aria-expanded={openMetric === "photos"}
          className={`flex flex-col items-center rounded-xl border px-3 py-2 transition-colors duration-150 ease-[var(--ease-camera)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber ${
            openMetric === "photos"
              ? "border-amber/60 bg-surface-elevated shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
              : "border-hairline bg-obsidian hover:bg-surface-elevated"
          }`}
        >
          <span className="text-xs leading-4 text-muted">Photos</span>
          <span
            className={`mt-1 font-mono text-sm leading-5 font-medium tabular-nums ${
              openMetric === "photos" ? "text-amber" : "text-bone"
            }`}
          >
            {config.photoCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => toggleMetric("interval")}
          disabled={config.photoCount <= 1}
          aria-expanded={openMetric === "interval"}
          className={`flex flex-col items-center rounded-xl border px-3 py-2 transition-colors duration-150 ease-[var(--ease-camera)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber disabled:pointer-events-none disabled:opacity-40 ${
            openMetric === "interval"
              ? "border-amber/60 bg-surface-elevated shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
              : "border-hairline bg-obsidian hover:bg-surface-elevated"
          }`}
        >
          <span className="text-xs leading-4 text-muted">Interval</span>
          <span
            className={`mt-1 font-mono text-sm leading-5 font-medium tabular-nums ${
              openMetric === "interval" ? "text-amber" : "text-bone"
            }`}
          >
            {config.photoCount <= 1 ? "—" : formatSeconds(config.intervalSec)}
          </span>
        </button>
      </div>
    </div>
  );
}
