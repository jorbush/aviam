import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FolderArchive,
  Share2,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  canNativeShareFiles,
  downloadPhotosAsZip,
  downloadPhotosIndividually,
  downloadSinglePhoto,
  getKeptPhotos,
  sharePhotosNative,
} from "../lib/exportPhotos";
import type { CapturedPhoto } from "../types";

interface ReviewViewProps {
  photos: CapturedPhoto[];
  onToggleKept: (photoId: string) => void;
  onSetAllKept: (kept: boolean) => void;
  onBackToCamera: () => void;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function ReviewView({
  photos,
  onToggleKept,
  onSetAllKept,
  onBackToCamera,
}: ReviewViewProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [busyAction, setBusyAction] = useState<"save" | "zip" | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const safeIndex = Math.min(selectedIndex, Math.max(0, photos.length - 1));
  const activePhoto = photos[safeIndex];
  const keptPhotos = useMemo(() => getKeptPhotos(photos), [photos]);
  const nativeShareAvailable = useMemo(() => canNativeShareFiles(keptPhotos), [keptPhotos]);

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((current) => (current === msg ? null : current));
    }, 2400);
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (photos.length === 0) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + photos.length) % photos.length);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % photos.length);
      } else if (event.key === " " || event.key.toLowerCase() === "k") {
        event.preventDefault();
        const current = photos[safeIndex];
        if (current) onToggleKept(current.id);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onToggleKept, photos, safeIndex]);

  const handleSaveSelected = async () => {
    if (keptPhotos.length === 0 || busyAction) return;
    setBusyAction("save");
    try {
      if (nativeShareAvailable) {
        const shared = await sharePhotosNative(keptPhotos);
        if (shared) {
          showToast(`Shared ${keptPhotos.length} ${keptPhotos.length === 1 ? "photo" : "photos"}`);
        }
      } else {
        await downloadPhotosIndividually(keptPhotos);
        showToast(`Saved ${keptPhotos.length} ${keptPhotos.length === 1 ? "photo" : "photos"}`);
      }
    } catch {
      showToast("Could not save photos — try ZIP export");
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadZip = async () => {
    if (keptPhotos.length === 0 || busyAction) return;
    setBusyAction("zip");
    try {
      await downloadPhotosAsZip(keptPhotos);
      showToast(`Saved ZIP (${keptPhotos.length} ${keptPhotos.length === 1 ? "photo" : "photos"})`);
    } catch {
      showToast("Failed to create ZIP archive");
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadSingle = () => {
    if (!activePhoto) return;
    downloadSinglePhoto(activePhoto);
    showToast(`Saved frame ${pad2(activePhoto.index)}`);
  };

  if (!activePhoto) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-obsidian p-6 text-center">
        <p className="text-sm text-secondary">No photos captured in this session</p>
        <button
          type="button"
          onClick={onBackToCamera}
          className="h-10 rounded-lg bg-bone px-4 text-sm font-medium text-obsidian transition-opacity duration-150 ease-[var(--ease-camera)] hover:opacity-90"
        >
          Back to camera
        </button>
      </div>
    );
  }

  const allKept = keptPhotos.length === photos.length;

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-obsidian text-bone">
      {/* Top Bar */}
      <header className="pt-safe flex shrink-0 items-center justify-between gap-4 border-b border-hairline bg-obsidian px-4 pb-3">
        <button
          type="button"
          onClick={onBackToCamera}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-hairline bg-surface px-3 text-sm font-medium text-bone transition-colors duration-150 ease-[var(--ease-camera)] hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber"
        >
          <ChevronLeft size={16} strokeWidth={1.5} className="text-secondary" />
          Camera
        </button>

        <p className="font-mono text-xs leading-4 text-secondary tabular-nums">
          {keptPhotos.length} of {photos.length} kept
        </p>

        <button
          type="button"
          onClick={() => onSetAllKept(!allKept)}
          className="inline-flex h-9 items-center rounded-lg border border-hairline bg-surface px-3 text-xs font-medium text-secondary transition-colors duration-150 ease-[var(--ease-camera)] hover:bg-surface-elevated hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber"
        >
          {allKept ? "Discard all" : "Keep all"}
        </button>
      </header>

      {/* Main Proofing Stage */}
      <main className="relative flex min-h-0 flex-1 flex-col items-center justify-center px-4 py-4">
        <div className="relative flex min-h-0 w-full max-w-2xl flex-1 items-center justify-center">
          <div className="relative flex max-h-full max-w-full items-center justify-center overflow-hidden rounded-xl border border-hairline-strong bg-surface">
            <img
              src={activePhoto.url}
              alt={`Captured photo ${activePhoto.index}`}
              className={`max-h-full max-w-full object-contain transition-[opacity,filter] duration-150 ease-[var(--ease-camera)] ${
                activePhoto.kept ? "opacity-100" : "opacity-35 grayscale"
              }`}
            />

            {/* Frame index + dimensions */}
            <div className="absolute top-3 left-3 rounded-md border border-hairline-strong bg-obsidian/80 px-2 py-1 font-mono text-xs leading-none text-bone tabular-nums backdrop-blur-md">
              {pad2(activePhoto.index)} / {pad2(photos.length)} · {activePhoto.width}×
              {activePhoto.height}
            </div>

            {!activePhoto.kept && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="rounded-md border border-crimson/40 bg-obsidian/85 px-3 py-1.5 font-mono text-xs font-medium text-crimson backdrop-blur-sm">
                  Discarded
                </span>
              </div>
            )}
          </div>

          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setSelectedIndex((prev) => (prev - 1 + photos.length) % photos.length)
                }
                aria-label="Previous photo"
                className="absolute left-2 inline-flex h-10 w-10 items-center justify-center rounded-lg border border-hairline-strong bg-obsidian/80 text-bone backdrop-blur-md transition-colors duration-150 ease-[var(--ease-camera)] hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-amber"
              >
                <ChevronLeft size={18} strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onClick={() => setSelectedIndex((prev) => (prev + 1) % photos.length)}
                aria-label="Next photo"
                className="absolute right-2 inline-flex h-10 w-10 items-center justify-center rounded-lg border border-hairline-strong bg-obsidian/80 text-bone backdrop-blur-md transition-colors duration-150 ease-[var(--ease-camera)] hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-amber"
              >
                <ChevronRight size={18} strokeWidth={1.5} />
              </button>
            </>
          )}
        </div>

        {/* Per-frame proofing controls */}
        <div className="mt-4 flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleKept(activePhoto.id)}
            aria-pressed={activePhoto.kept}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-hairline-strong bg-surface-elevated px-3 text-xs font-medium text-bone shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-colors duration-150 ease-[var(--ease-camera)] hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber"
          >
            {activePhoto.kept ? (
              <>
                <Trash2 size={16} strokeWidth={1.5} className="text-secondary" />
                Discard shot
              </>
            ) : (
              <>
                <Undo2 size={16} strokeWidth={1.5} className="text-secondary" />
                Restore shot
              </>
            )}
            <kbd className="hidden rounded border border-hairline bg-obsidian px-1.5 py-0.5 font-mono text-xs leading-none text-muted sm:inline-block">
              K
            </kbd>
          </button>

          <button
            type="button"
            onClick={handleDownloadSingle}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-hairline bg-surface px-3 text-xs font-medium text-secondary transition-colors duration-150 ease-[var(--ease-camera)] hover:bg-surface-elevated hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber"
          >
            <Download size={16} strokeWidth={1.5} />
            Save single
          </button>
        </div>

        {statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className="animate-popover-enter pointer-events-none absolute bottom-16 rounded-lg border border-hairline-strong bg-surface-elevated px-3 py-2 text-xs font-medium text-bone"
          >
            {statusMessage}
          </div>
        )}
      </main>

      {/* Contact Sheet Filmstrip */}
      <div className="shrink-0 border-t border-hairline bg-surface px-4 py-3">
        <div
          className="mx-auto flex max-w-2xl items-center justify-start gap-2 overflow-x-auto sm:justify-center"
          role="listbox"
          aria-label="Captured photos"
        >
          {photos.map((photo, idx) => {
            const isSelected = idx === safeIndex;
            return (
              <button
                key={photo.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => setSelectedIndex(idx)}
                className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition-[border-color,opacity] duration-150 ease-[var(--ease-camera)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber ${
                  isSelected
                    ? "border-amber opacity-100"
                    : "border-hairline opacity-75 hover:opacity-100"
                }`}
              >
                <img
                  src={photo.url}
                  alt={`Thumbnail ${photo.index}`}
                  className={`h-full w-full object-cover ${photo.kept ? "" : "opacity-35 grayscale"}`}
                />
                <span className="absolute bottom-0 left-0 rounded-tr bg-obsidian/85 px-1.5 py-0.5 font-mono text-xs leading-none text-bone tabular-nums">
                  {pad2(photo.index)}
                </span>
                <span
                  className={`absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded ${
                    photo.kept ? "bg-amber text-obsidian" : "bg-obsidian/85 text-muted"
                  }`}
                >
                  {photo.kept ? (
                    <Check size={12} strokeWidth={2} />
                  ) : (
                    <X size={12} strokeWidth={2} />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Export Footer */}
      <footer className="pb-safe shrink-0 border-t border-hairline bg-surface px-4 pt-3">
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          <button
            type="button"
            onClick={handleSaveSelected}
            disabled={keptPhotos.length === 0 || busyAction !== null}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-bone px-4 text-sm font-medium text-obsidian transition-opacity duration-150 ease-[var(--ease-camera)] hover:opacity-90 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber disabled:pointer-events-none disabled:opacity-40"
          >
            {nativeShareAvailable ? (
              <Share2 size={16} strokeWidth={1.5} />
            ) : (
              <Download size={16} strokeWidth={1.5} />
            )}
            {busyAction === "save"
              ? "Saving"
              : keptPhotos.length === 0
                ? "Select photos to save"
                : nativeShareAvailable
                  ? `Save to Photos (${keptPhotos.length})`
                  : `Save ${keptPhotos.length} ${keptPhotos.length === 1 ? "Photo" : "Photos"}`}
          </button>

          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={keptPhotos.length === 0 || busyAction !== null}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-hairline-strong bg-surface-elevated px-4 text-sm font-medium text-bone shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-colors duration-150 ease-[var(--ease-camera)] hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber disabled:pointer-events-none disabled:opacity-40"
          >
            <FolderArchive size={16} strokeWidth={1.5} className="text-secondary" />
            {busyAction === "zip" ? "Zipping" : "ZIP"}
          </button>
        </div>
      </footer>
    </div>
  );
}
