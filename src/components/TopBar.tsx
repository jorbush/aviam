import { FlipHorizontal2, Grid3x3, SwitchCamera, Volume2, VolumeX } from "lucide-react";
import type { AspectRatio } from "../types";

interface TopBarProps {
  aspectRatio: AspectRatio;
  showGrid: boolean;
  soundEnabled: boolean;
  mirrored: boolean;
  hasMultipleCameras: boolean;
  isDemoMode: boolean;
  isRunning: boolean;
  onCycleAspectRatio: () => void;
  onToggleGrid: () => void;
  onToggleSound: () => void;
  onToggleMirror: () => void;
  onSwitchCamera: () => void;
  onExitDemoCamera: () => void;
}

export function TopBar({
  aspectRatio,
  showGrid,
  soundEnabled,
  mirrored,
  hasMultipleCameras,
  isDemoMode,
  isRunning,
  onCycleAspectRatio,
  onToggleGrid,
  onToggleSound,
  onToggleMirror,
  onSwitchCamera,
  onExitDemoCamera,
}: TopBarProps) {
  const controlBase =
    "inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors duration-150 ease-[var(--ease-camera)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber disabled:pointer-events-none disabled:opacity-35";

  const activeControl =
    "border-hairline-strong bg-surface-elevated text-bone shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] hover:bg-surface-elevated";

  const quietControl =
    "border-hairline bg-surface text-muted hover:text-bone hover:bg-surface-elevated";

  return (
    <header className="pt-safe z-20 flex shrink-0 items-center justify-between gap-4 border-b border-hairline bg-obsidian px-4 pb-3">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full transition-colors duration-150 ease-[var(--ease-camera)] ${
              isRunning ? "bg-crimson" : "bg-amber"
            }`}
          />
          <span className="text-base leading-none font-semibold text-bone">aviam</span>
        </div>

        {isDemoMode && (
          <button
            type="button"
            onClick={onExitDemoCamera}
            disabled={isRunning}
            title="Switch to device camera"
            className="rounded-md border border-hairline-strong bg-surface-elevated px-2 py-1 font-mono text-xs leading-none text-secondary transition-colors duration-150 ease-[var(--ease-camera)] hover:text-bone disabled:opacity-40"
          >
            Demo
          </button>
        )}
      </div>

      <div className="flex items-center gap-2" role="toolbar" aria-label="Camera controls">
        <button
          type="button"
          onClick={onToggleSound}
          aria-label={soundEnabled ? "Mute countdown sounds" : "Unmute countdown sounds"}
          aria-pressed={soundEnabled}
          title={soundEnabled ? "Sound on" : "Sound muted"}
          className={`${controlBase} ${soundEnabled ? activeControl : quietControl}`}
        >
          {soundEnabled ? (
            <Volume2 size={16} strokeWidth={1.5} />
          ) : (
            <VolumeX size={16} strokeWidth={1.5} />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleGrid}
          disabled={isRunning}
          aria-label={showGrid ? "Hide composition grid" : "Show composition grid"}
          aria-pressed={showGrid}
          title="Composition grid"
          className={`${controlBase} ${showGrid ? activeControl : quietControl}`}
        >
          <Grid3x3 size={16} strokeWidth={1.5} />
        </button>

        <button
          type="button"
          onClick={onCycleAspectRatio}
          disabled={isRunning}
          aria-label={`Aspect ratio ${aspectRatio}, tap to change`}
          title="Cycle aspect ratio"
          className="inline-flex h-9 min-w-12 items-center justify-center rounded-lg border border-hairline bg-surface px-3 font-mono text-xs font-medium text-bone tabular-nums transition-colors duration-150 ease-[var(--ease-camera)] hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber disabled:pointer-events-none disabled:opacity-35"
        >
          {aspectRatio}
        </button>

        <button
          type="button"
          onClick={onToggleMirror}
          disabled={isRunning}
          aria-label={mirrored ? "Disable mirror flip" : "Enable mirror flip"}
          aria-pressed={mirrored}
          title={mirrored ? "Mirrored" : "Unmirrored"}
          className={`${controlBase} ${mirrored ? activeControl : quietControl}`}
        >
          <FlipHorizontal2 size={16} strokeWidth={1.5} />
        </button>

        <button
          type="button"
          onClick={onSwitchCamera}
          disabled={isRunning || !hasMultipleCameras}
          aria-label="Switch front or rear camera"
          title={hasMultipleCameras ? "Switch camera" : "Single camera connected"}
          className={`${controlBase} border-hairline bg-surface text-secondary hover:bg-surface-elevated hover:text-bone`}
        >
          <SwitchCamera size={16} strokeWidth={1.5} />
        </button>
      </div>
    </header>
  );
}
