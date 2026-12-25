import { useCallback, useEffect, useRef, useState } from "react";
import { captureFrameFromVideo } from "../lib/capture";
import { soundEngine } from "../lib/soundEngine";
import { createIdleSnapshot, MultiShotTimerEngine } from "../lib/timerEngine";
import type { AspectRatio, CapturedPhoto, TimerConfig, TimerSnapshot } from "../types";
import { useWakeLock } from "./useWakeLock";

interface UseMultiShotTimerParams {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  config: TimerConfig;
  aspectRatio: AspectRatio;
  mirrored: boolean;
  soundEnabled: boolean;
  onSessionFinished: (photos: CapturedPhoto[]) => void;
}

export function useMultiShotTimer({
  videoRef,
  config,
  aspectRatio,
  mirrored,
  soundEnabled,
  onSessionFinished,
}: UseMultiShotTimerParams) {
  const [snapshot, setSnapshot] = useState<TimerSnapshot>(() =>
    createIdleSnapshot(config.photoCount),
  );
  const [sessionPhotos, setSessionPhotos] = useState<CapturedPhoto[]>([]);
  const [isFlashing, setIsFlashing] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);

  const engineRef = useRef<MultiShotTimerEngine | null>(null);
  const sessionPhotosRef = useRef<CapturedPhoto[]>([]);
  const flashTimeoutRef = useRef<number | null>(null);
  const { acquire: acquireWakeLock, release: releaseWakeLock } = useWakeLock();

  useEffect(() => {
    soundEngine.setEnabled(soundEnabled);
  }, [soundEnabled]);

  const triggerFlash = useCallback(() => {
    setIsFlashing(true);
    if (flashTimeoutRef.current !== null) {
      window.clearTimeout(flashTimeoutRef.current);
    }
    flashTimeoutRef.current = window.setTimeout(() => {
      setIsFlashing(false);
      flashTimeoutRef.current = null;
    }, 180);
  }, []);

  const clearPhotos = useCallback((photosToRevoke?: CapturedPhoto[]) => {
    const list = photosToRevoke ?? sessionPhotosRef.current;
    for (const photo of list) {
      URL.revokeObjectURL(photo.url);
    }
    if (!photosToRevoke) {
      sessionPhotosRef.current = [];
      setSessionPhotos([]);
    }
  }, []);

  const start = useCallback(() => {
    if (engineRef.current?.isRunning()) return;
    setCaptureError(null);

    // Unlock Web Audio right on the user gesture for iOS Safari
    soundEngine.setEnabled(soundEnabled);
    soundEngine.unlock();

    // Release any previous session object URLs before starting fresh
    clearPhotos();
    void acquireWakeLock();

    const engine = new MultiShotTimerEngine(config, {
      onStateChange: (nextSnapshot) => {
        setSnapshot(nextSnapshot);
      },
      onCountdownTick: (secondsLeft) => {
        soundEngine.playCountdownTick(secondsLeft);
      },
      onCapture: async (shotIndex) => {
        const video = videoRef.current;
        if (!video) {
          throw new Error("Camera viewfinder is not mounted.");
        }

        triggerFlash();
        soundEngine.playShutter();

        const captured = await captureFrameFromVideo(video, {
          aspectRatio,
          mirrored,
        });

        const photo: CapturedPhoto = {
          id: `${Date.now()}-${shotIndex}-${Math.random().toString(36).slice(2, 7)}`,
          index: shotIndex,
          blob: captured.blob,
          url: captured.url,
          width: captured.width,
          height: captured.height,
          capturedAt: Date.now(),
          aspectRatio,
          kept: true,
        };

        sessionPhotosRef.current = [...sessionPhotosRef.current, photo];
        setSessionPhotos(sessionPhotosRef.current);
      },
      onComplete: () => {
        engineRef.current = null;
        void releaseWakeLock();
        soundEngine.playComplete();
        if (sessionPhotosRef.current.length > 0) {
          onSessionFinished(sessionPhotosRef.current);
        }
      },
      onCancel: () => {
        engineRef.current = null;
        void releaseWakeLock();
        if (sessionPhotosRef.current.length > 0) {
          onSessionFinished(sessionPhotosRef.current);
        }
      },
    });

    engineRef.current = engine;
    void engine.start().catch((err) => {
      engineRef.current = null;
      void releaseWakeLock();
      setCaptureError(err instanceof Error ? err.message : "Failed to capture photo.");
    });
  }, [
    acquireWakeLock,
    aspectRatio,
    clearPhotos,
    config,
    mirrored,
    onSessionFinished,
    releaseWakeLock,
    soundEnabled,
    triggerFlash,
    videoRef,
  ]);

  const cancel = useCallback(() => {
    engineRef.current?.cancel();
  }, []);

  const togglePhotoKept = useCallback((photoId: string) => {
    sessionPhotosRef.current = sessionPhotosRef.current.map((photo) =>
      photo.id === photoId ? { ...photo, kept: !photo.kept } : photo,
    );
    setSessionPhotos(sessionPhotosRef.current);
  }, []);

  const setAllKept = useCallback((kept: boolean) => {
    sessionPhotosRef.current = sessionPhotosRef.current.map((photo) => ({ ...photo, kept }));
    setSessionPhotos(sessionPhotosRef.current);
  }, []);

  useEffect(() => {
    return () => {
      engineRef.current?.cancel();
      if (flashTimeoutRef.current !== null) {
        window.clearTimeout(flashTimeoutRef.current);
      }
      for (const photo of sessionPhotosRef.current) {
        URL.revokeObjectURL(photo.url);
      }
    };
  }, []);

  const isRunning = snapshot.phase !== "idle";

  return {
    snapshot,
    isRunning,
    isFlashing,
    sessionPhotos,
    captureError,
    start,
    cancel,
    togglePhotoKept,
    setAllKept,
    clearPhotos,
  };
}
