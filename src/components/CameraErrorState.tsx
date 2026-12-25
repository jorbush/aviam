import { Aperture, CameraOff, RefreshCw } from "lucide-react";
import type { CameraErrorInfo } from "../hooks/useCamera";

interface CameraErrorStateProps {
  error: CameraErrorInfo;
  onRetry: () => void;
  onStartDemo: () => void;
}

export function CameraErrorState({ error, onRetry, onStartDemo }: CameraErrorStateProps) {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center bg-obsidian p-6">
      <div className="w-full max-w-sm rounded-2xl border border-hairline-strong bg-surface p-6 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-hairline bg-surface-elevated text-secondary">
          <CameraOff size={20} strokeWidth={1.5} />
        </div>
        <h1 className="text-base font-medium text-bone">{error.title}</h1>
        <p className="mt-2 text-sm leading-5 text-secondary">{error.message}</p>

        <div className="mt-6 flex flex-col gap-2">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-bone px-4 text-sm font-medium text-obsidian transition-opacity duration-150 ease-[var(--ease-camera)] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber"
          >
            <RefreshCw size={16} strokeWidth={1.5} />
            Retry camera
          </button>
          <button
            type="button"
            onClick={onStartDemo}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-hairline-strong bg-surface-elevated px-4 text-sm font-medium text-bone shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-colors duration-150 ease-[var(--ease-camera)] hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber"
          >
            <Aperture size={16} strokeWidth={1.5} className="text-secondary" />
            Use demo camera
          </button>
        </div>
      </div>
    </div>
  );
}
