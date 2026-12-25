import type { CapturedPhoto, TimerConfig, TimerSnapshot } from "../types";

interface ShutterControlsProps {
  config: TimerConfig;
  snapshot: TimerSnapshot;
  isRunning: boolean;
  canShoot: boolean;
  lastSessionPhotos: CapturedPhoto[];
  onStart: () => void;
  onCancel: () => void;
  onOpenReview: () => void;
}

export function ShutterControls({
  config,
  snapshot,
  isRunning,
  canShoot,
  lastSessionPhotos,
  onStart,
  onCancel,
  onOpenReview,
}: ShutterControlsProps) {
  const totalEstimatedSec =
    config.initialDelaySec + Math.max(0, config.photoCount - 1) * config.intervalSec;

  const progressRatio =
    isRunning && snapshot.totalPhaseMs > 0
      ? Math.min(
          1,
          Math.max(0, (snapshot.totalPhaseMs - snapshot.remainingMs) / snapshot.totalPhaseMs),
        )
      : 0;

  const ringRadius = 36;
  const circumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  const latestPhoto = lastSessionPhotos[lastSessionPhotos.length - 1];

  return (
    <div className="pb-safe mx-auto grid w-full max-w-md shrink-0 grid-cols-3 items-center px-6 pt-3">
      {/* Left slot: Latest session contact thumbnail */}
      <div className="flex justify-start">
        {!isRunning && latestPhoto ? (
          <button
            type="button"
            onClick={onOpenReview}
            aria-label={`Review ${lastSessionPhotos.length} captured photos`}
            className="relative h-12 w-12 overflow-hidden rounded-xl border border-hairline-strong bg-obsidian transition-colors duration-150 ease-[var(--ease-camera)] hover:border-bone/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber"
          >
            <img
              src={latestPhoto.url}
              alt="Latest captured shot"
              className="h-full w-full object-cover"
            />
            <span className="absolute right-0 bottom-0 rounded-tl bg-obsidian/90 px-1.5 py-0.5 font-mono text-xs leading-none font-medium text-bone tabular-nums">
              {String(lastSessionPhotos.length).padStart(2, "0")}
            </span>
          </button>
        ) : (
          <div className="h-12 w-12" aria-hidden="true" />
        )}
      </div>

      {/* Center slot: Concentric shutter release / stop control */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={isRunning ? onCancel : onStart}
          disabled={!isRunning && !canShoot}
          aria-label={isRunning ? "Cancel timed photo sequence" : "Start timed photo sequence"}
          className="group relative flex h-20 w-20 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber disabled:pointer-events-none disabled:opacity-40"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 80 80"
            className="absolute inset-0 h-full w-full -rotate-90"
          >
            <circle
              cx="40"
              cy="40"
              r={ringRadius}
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              className={isRunning ? "text-surface-elevated" : "text-bone/85"}
            />
            {isRunning && (
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="text-amber transition-[stroke-dashoffset] duration-150 ease-[var(--ease-camera)]"
              />
            )}
          </svg>

          {isRunning ? (
            <span className="h-6 w-6 rounded-md bg-crimson transition-transform duration-150 ease-[var(--ease-camera)] group-active:scale-95" />
          ) : (
            <span className="h-14 w-14 rounded-full bg-bone transition-[transform,opacity] duration-150 ease-[var(--ease-camera)] group-hover:opacity-90 group-active:scale-[0.96]" />
          )}
        </button>
      </div>

      {/* Right slot: Quiet sequence duration readout */}
      <div className="flex justify-end">
        <div className="text-right font-mono text-xs leading-4 tabular-nums">
          {isRunning ? (
            <span className="text-crimson">Stop</span>
          ) : (
            <span className="text-muted">
              {Number.isInteger(totalEstimatedSec)
                ? `${totalEstimatedSec}s`
                : `${totalEstimatedSec.toFixed(1)}s`}{" "}
              total
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
