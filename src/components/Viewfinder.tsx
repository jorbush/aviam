import { useEffect, useRef, useState } from "react";
import { getEffectiveAspectRatio } from "../lib/aspectRatio";
import type { AspectRatio, CapturedPhoto, TimerSnapshot } from "../types";

interface ViewfinderProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  streamWidth: number;
  streamHeight: number;
  aspectRatio: AspectRatio;
  mirrored: boolean;
  showGrid: boolean;
  isFlashing: boolean;
  isInitializing: boolean;
  snapshot: TimerSnapshot;
  capturedPhotos: CapturedPhoto[];
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function Viewfinder({
  videoRef,
  streamWidth,
  streamHeight,
  aspectRatio,
  mirrored,
  showGrid,
  isFlashing,
  isInitializing,
  snapshot,
  capturedPhotos,
}: ViewfinderProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageBounds, setStageBounds] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      setStageBounds({ width: rect.width, height: rect.height });
    };

    update();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }

    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const effectiveRatio = getEffectiveAspectRatio(aspectRatio, streamWidth, streamHeight);

  // Fit the exact aspect-ratio crop frame cleanly inside the optical stage
  let frameStyle: React.CSSProperties | undefined;
  if (stageBounds.width > 0 && stageBounds.height > 0) {
    const stageRatio = stageBounds.width / stageBounds.height;
    if (stageRatio > effectiveRatio) {
      const height = Math.floor(stageBounds.height);
      const width = Math.floor(height * effectiveRatio);
      frameStyle = { width: `${width}px`, height: `${height}px` };
    } else {
      const width = Math.floor(stageBounds.width);
      const height = Math.floor(width / effectiveRatio);
      frameStyle = { width: `${width}px`, height: `${height}px` };
    }
  }

  const isCounting =
    snapshot.phase === "initial_countdown" || snapshot.phase === "interval_countdown";
  const showWholeSecond = isCounting && snapshot.totalPhaseMs >= 1000 && snapshot.remainingMs > 0;
  const countdownSecond = showWholeSecond ? Math.ceil(snapshot.remainingMs / 1000) : null;
  const isSubSecondInterval =
    snapshot.phase === "interval_countdown" &&
    snapshot.totalPhaseMs > 0 &&
    snapshot.totalPhaseMs < 1000;

  return (
    <div
      ref={stageRef}
      className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-obsidian px-4 py-3"
    >
      <div
        style={frameStyle}
        className="relative h-full w-full overflow-hidden rounded-xl border border-hairline-strong bg-surface"
      >
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`h-full w-full object-cover transition-transform duration-150 ease-[var(--ease-camera)] ${
            mirrored ? "-scale-x-100" : ""
          }`}
        />

        {isInitializing && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-surface">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-hairline-strong border-t-amber" />
            <p className="text-xs text-muted">Starting camera</p>
          </div>
        )}

        {/* Signature: etched rangefinder corner ticks */}
        {!isInitializing && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-3">
            <span className="absolute top-0 left-0 h-3 w-3 border-t border-l border-bone/45" />
            <span className="absolute top-0 right-0 h-3 w-3 border-t border-r border-bone/45" />
            <span className="absolute bottom-0 left-0 h-3 w-3 border-b border-l border-bone/45" />
            <span className="absolute right-0 bottom-0 h-3 w-3 border-r border-b border-bone/45" />
          </div>
        )}

        {/* Rule-of-thirds composition grid */}
        {showGrid && !isInitializing && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute inset-y-0 left-1/3 w-px bg-bone/18" />
            <div className="absolute inset-y-0 left-2/3 w-px bg-bone/18" />
            <div className="absolute inset-x-0 top-1/3 h-px bg-bone/18" />
            <div className="absolute inset-x-0 top-2/3 h-px bg-bone/18" />
            <div className="absolute top-1/2 left-1/2 h-3 w-px -translate-x-1/2 -translate-y-1/2 bg-bone/35" />
            <div className="absolute top-1/2 left-1/2 h-px w-3 -translate-x-1/2 -translate-y-1/2 bg-bone/35" />
          </div>
        )}

        {/* Active session frame counter HUD */}
        {snapshot.phase !== "idle" && (
          <div className="pointer-events-none absolute inset-x-0 top-4 flex justify-center px-4">
            <div className="flex items-center gap-3 rounded-lg border border-hairline-strong bg-obsidian/80 px-3 py-2 backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-amber" />
              <span className="font-mono text-xs leading-none text-bone tabular-nums">
                {snapshot.phase === "initial_countdown"
                  ? `Ready · ${pad2(snapshot.totalShots)} ${snapshot.totalShots === 1 ? "frame" : "frames"}`
                  : snapshot.phase === "capturing"
                    ? `Frame ${pad2(snapshot.shotIndex)} / ${pad2(snapshot.totalShots)}`
                    : `${pad2(snapshot.shotIndex)} / ${pad2(snapshot.totalShots)} · Next`}
              </span>
              {snapshot.totalShots > 1 && (
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(snapshot.totalShots, 10) }).map((_, idx) => {
                    const shotNum = idx + 1;
                    const taken = shotNum <= capturedPhotos.length;
                    return (
                      <span
                        key={shotNum}
                        className={`h-1.5 w-1.5 rounded-full transition-colors duration-150 ${
                          taken ? "bg-amber" : "bg-bone/25"
                        }`}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Oversized distance-readable countdown numeral */}
        {countdownSecond !== null && (
          <div
            aria-live="assertive"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <span
              key={`${snapshot.phase}-${snapshot.shotIndex}-${countdownSecond}`}
              className={`animate-countdown-pop select-none font-mono text-[clamp(5.5rem,24vw,11rem)] leading-none font-semibold tracking-[-0.03em] tabular-nums [text-shadow:0_4px_24px_rgba(0,0,0,0.65)] ${
                countdownSecond <= 3 ? "text-amber" : "text-bone"
              }`}
            >
              {countdownSecond}
            </span>
          </div>
        )}

        {isSubSecondInterval && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="rounded-lg border border-hairline-strong bg-obsidian/80 px-4 py-2 font-mono text-sm font-medium text-amber tabular-nums backdrop-blur-sm">
              Next frame
            </span>
          </div>
        )}

        {/* Live contact-strip of captured frames */}
        {snapshot.phase !== "idle" && capturedPhotos.length > 0 && (
          <div className="pointer-events-none absolute inset-x-4 bottom-4 flex justify-center">
            <div className="flex max-w-full items-center gap-2 overflow-hidden rounded-xl border border-hairline-strong bg-obsidian/80 p-1 backdrop-blur-md">
              {capturedPhotos.slice(-6).map((photo) => (
                <div
                  key={photo.id}
                  className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-hairline-strong"
                >
                  <img
                    src={photo.url}
                    alt={`Frame ${pad2(photo.index)}`}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute right-0 bottom-0 rounded-tl bg-obsidian/85 px-1 font-mono text-xs leading-tight text-bone tabular-nums">
                    {pad2(photo.index)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Capture flash overlay */}
        {isFlashing && (
          <div
            aria-hidden="true"
            className="animate-shutter-flash pointer-events-none absolute inset-0 bg-bone"
          />
        )}
      </div>
    </div>
  );
}
