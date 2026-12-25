import { useCallback, useEffect, useRef, useState } from "react";
import { CameraErrorState } from "./components/CameraErrorState";
import { ReviewView } from "./components/ReviewView";
import { ShutterControls } from "./components/ShutterControls";
import { TimerConfigBar } from "./components/TimerConfigBar";
import { TopBar } from "./components/TopBar";
import { Viewfinder } from "./components/Viewfinder";
import { useCamera } from "./hooks/useCamera";
import { useMultiShotTimer } from "./hooks/useMultiShotTimer";
import { getNextAspectRatio } from "./lib/aspectRatio";
import { loadPreferences, savePreferences } from "./lib/storage";
import type { AppPreferences, TimerConfig } from "./types";

type ActiveScreen = "camera" | "review";

export function App() {
  const [preferences, setPreferences] = useState<AppPreferences>(() => loadPreferences());
  const [screen, setScreen] = useState<ActiveScreen>("camera");
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    savePreferences(preferences);
  }, [preferences]);

  const {
    state: camera,
    switchCamera,
    toggleMirror,
    retryCamera,
    startDemoCamera,
    reattachVideo,
  } = useCamera(videoRef);

  useEffect(() => {
    if (screen === "camera") {
      reattachVideo();
    }
  }, [reattachVideo, screen]);

  const handleSessionFinished = useCallback(() => {
    setScreen("review");
  }, []);

  const {
    snapshot,
    isRunning,
    isFlashing,
    sessionPhotos,
    captureError,
    start,
    cancel,
    togglePhotoKept,
    setAllKept,
  } = useMultiShotTimer({
    videoRef,
    config: preferences.timer,
    aspectRatio: preferences.aspectRatio,
    mirrored: camera.mirrored,
    soundEnabled: preferences.soundEnabled,
    onSessionFinished: handleSessionFinished,
  });

  const handleTimerConfigChange = useCallback((nextTimer: TimerConfig) => {
    setPreferences((prev) => ({ ...prev, timer: nextTimer }));
  }, []);

  const handleCycleAspectRatio = useCallback(() => {
    setPreferences((prev) => ({
      ...prev,
      aspectRatio: getNextAspectRatio(prev.aspectRatio),
    }));
  }, []);

  const handleToggleGrid = useCallback(() => {
    setPreferences((prev) => ({ ...prev, showGrid: !prev.showGrid }));
  }, []);

  const handleToggleSound = useCallback(() => {
    setPreferences((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, []);

  // Keyboard shortcuts while on the camera screen (Space/Enter to start or stop, Escape to stop)
  useEffect(() => {
    if (screen !== "camera") return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "BUTTON" || target.tagName === "INPUT")) {
        if (event.key !== "Escape") return;
      }

      if (event.key === "Escape" && isRunning) {
        event.preventDefault();
        cancel();
      } else if (event.key === " " && camera.status === "ready") {
        event.preventDefault();
        if (isRunning) {
          cancel();
        } else {
          start();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [camera.status, cancel, isRunning, screen, start]);

  if (screen === "review") {
    return (
      <>
        <div aria-hidden="true" className="ios-top-edge-guard" />
        <ReviewView
          photos={sessionPhotos}
          onToggleKept={togglePhotoKept}
          onSetAllKept={setAllKept}
          onBackToCamera={() => setScreen("camera")}
        />
      </>
    );
  }

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-obsidian text-bone">
      <div aria-hidden="true" className="ios-top-edge-guard" />
      <TopBar
        aspectRatio={preferences.aspectRatio}
        showGrid={preferences.showGrid}
        soundEnabled={preferences.soundEnabled}
        mirrored={camera.mirrored}
        hasMultipleCameras={camera.hasMultipleCameras}
        isDemoMode={camera.isDemoMode}
        isRunning={isRunning}
        onCycleAspectRatio={handleCycleAspectRatio}
        onToggleGrid={handleToggleGrid}
        onToggleSound={handleToggleSound}
        onToggleMirror={toggleMirror}
        onSwitchCamera={() => void switchCamera()}
        onExitDemoCamera={retryCamera}
      />

      {camera.status === "error" && camera.error ? (
        <CameraErrorState
          error={camera.error}
          onRetry={retryCamera}
          onStartDemo={() => void startDemoCamera()}
        />
      ) : (
        <Viewfinder
          videoRef={videoRef}
          streamWidth={camera.streamWidth}
          streamHeight={camera.streamHeight}
          aspectRatio={preferences.aspectRatio}
          mirrored={camera.mirrored}
          showGrid={preferences.showGrid}
          isFlashing={isFlashing}
          isInitializing={camera.status === "initializing"}
          snapshot={snapshot}
          capturedPhotos={sessionPhotos}
        />
      )}

      {captureError && (
        <div className="mx-auto mb-2 max-w-md px-4">
          <p className="rounded-lg border border-crimson/35 bg-surface-elevated px-3 py-2 text-center text-xs text-crimson">
            {captureError}
          </p>
        </div>
      )}

      <div className="shrink-0 border-t border-hairline bg-surface">
        <TimerConfigBar
          config={preferences.timer}
          snapshot={snapshot}
          isRunning={isRunning}
          onChange={handleTimerConfigChange}
        />

        <ShutterControls
          config={preferences.timer}
          snapshot={snapshot}
          isRunning={isRunning}
          canShoot={camera.status === "ready"}
          lastSessionPhotos={sessionPhotos}
          onStart={start}
          onCancel={cancel}
          onOpenReview={() => setScreen("review")}
        />
      </div>
    </div>
  );
}
