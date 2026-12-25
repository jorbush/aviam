import { useCallback, useEffect, useRef, useState } from "react";
import { createDemoCameraStream, type DemoStreamHandle } from "../lib/capture";
import type { FacingMode } from "../types";

export type CameraStatus = "initializing" | "ready" | "error";

export interface CameraErrorInfo {
  code: "permission_denied" | "not_found" | "insecure_context" | "unknown";
  title: string;
  message: string;
}

export interface CameraState {
  status: CameraStatus;
  error: CameraErrorInfo | null;
  facingMode: FacingMode;
  mirrored: boolean;
  hasMultipleCameras: boolean;
  isDemoMode: boolean;
  streamWidth: number;
  streamHeight: number;
}

function classifyCameraError(error: unknown): CameraErrorInfo {
  if (typeof window !== "undefined" && !window.isSecureContext) {
    return {
      code: "insecure_context",
      title: "HTTPS required for camera",
      message:
        "Browsers only unlock the camera on localhost or HTTPS connections. Open aviam over HTTPS or launch Demo Camera to preview.",
    };
  }

  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
      return {
        code: "permission_denied",
        title: "Camera permission blocked",
        message:
          "Allow camera access in your browser site settings, then tap Retry Camera—or launch Demo Camera to test the timer flow.",
      };
    }
    if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
      return {
        code: "not_found",
        title: "No camera detected",
        message:
          "Connect a webcam or open aviam on a phone with a camera. You can also try Demo Camera right away.",
      };
    }
  }

  return {
    code: "unknown",
    title: "Could not start camera",
    message:
      error instanceof Error
        ? error.message
        : "An unexpected error occurred while initializing the camera.",
  };
}

export function useCamera(videoRef: React.RefObject<HTMLVideoElement | null>) {
  const [status, setStatus] = useState<CameraStatus>("initializing");
  const [error, setError] = useState<CameraErrorInfo | null>(null);
  const [facingMode, setFacingMode] = useState<FacingMode>("user");
  const [mirrored, setMirrored] = useState<boolean>(true);
  const [hasMultipleCameras, setHasMultipleCameras] = useState<boolean>(false);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
  const [streamSize, setStreamSize] = useState<{ width: number; height: number }>({
    width: 1280,
    height: 960,
  });

  const streamRef = useRef<MediaStream | null>(null);
  const demoHandleRef = useRef<DemoStreamHandle | null>(null);
  const deviceIdsRef = useRef<string[]>([]);
  const activeDeviceIdxRef = useRef<number>(0);
  const requestIdRef = useRef<number>(0);

  const stopActiveStream = useCallback(() => {
    if (demoHandleRef.current) {
      demoHandleRef.current.stop();
      demoHandleRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    const video = videoRef.current;
    if (video) {
      video.srcObject = null;
    }
  }, [videoRef]);

  const attachStreamToVideo = useCallback(
    async (stream: MediaStream) => {
      const video = videoRef.current;
      if (!video) return;

      video.srcObject = stream;
      await new Promise<void>((resolve) => {
        const onLoaded = () => {
          video.removeEventListener("loadedmetadata", onLoaded);
          resolve();
        };
        if (video.readyState >= 1) {
          resolve();
        } else {
          video.addEventListener("loadedmetadata", onLoaded, { once: true });
        }
      });

      try {
        await video.play();
      } catch {
        // Muted inline playback can already be playing
      }

      if (video.videoWidth > 0 && video.videoHeight > 0) {
        setStreamSize({ width: video.videoWidth, height: video.videoHeight });
      }
    },
    [videoRef],
  );

  const refreshDevices = useCallback(async (activeStream: MediaStream) => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((device) => device.kind === "videoinput");
      deviceIdsRef.current = videoInputs.map((d) => d.deviceId).filter(Boolean);
      setHasMultipleCameras(videoInputs.length > 1);

      const currentTrack = activeStream.getVideoTracks()[0];
      const currentDeviceId = currentTrack?.getSettings().deviceId;
      if (currentDeviceId) {
        const idx = deviceIdsRef.current.indexOf(currentDeviceId);
        if (idx >= 0) activeDeviceIdxRef.current = idx;
      }
    } catch {
      // Non-fatal if device enumeration fails
    }
  }, []);

  const openRealCamera = useCallback(
    async (targetFacing: FacingMode, explicitDeviceId?: string) => {
      const currentReq = ++requestIdRef.current;
      stopActiveStream();

      if (!navigator.mediaDevices?.getUserMedia) {
        await Promise.resolve();
        if (requestIdRef.current !== currentReq) return;
        setStatus("error");
        setError(classifyCameraError(new Error("Camera API unavailable in this browser.")));
        return;
      }

      const videoConstraints: MediaTrackConstraints = explicitDeviceId
        ? {
            deviceId: { exact: explicitDeviceId },
            width: { ideal: 1920 },
            height: { ideal: 1440 },
          }
        : {
            facingMode: { ideal: targetFacing },
            width: { ideal: 1920 },
            height: { ideal: 1440 },
          };

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        });

        if (requestIdRef.current !== currentReq) {
          for (const track of stream.getTracks()) {
            track.stop();
          }
          return;
        }

        streamRef.current = stream;
        await attachStreamToVideo(stream);
        await refreshDevices(stream);

        if (requestIdRef.current !== currentReq) return;

        const trackFacing = stream.getVideoTracks()[0]?.getSettings().facingMode;
        const resolvedFacing: FacingMode =
          trackFacing === "environment"
            ? "environment"
            : trackFacing === "user"
              ? "user"
              : targetFacing;

        setIsDemoMode(false);
        setFacingMode(resolvedFacing);
        setMirrored(resolvedFacing === "user");
        setError(null);
        setStatus("ready");
      } catch (err) {
        if (requestIdRef.current !== currentReq) return;
        stopActiveStream();
        setIsDemoMode(false);
        setStatus("error");
        setError(classifyCameraError(err));
      }
    },
    [attachStreamToVideo, refreshDevices, stopActiveStream],
  );

  const startRealCamera = useCallback(
    async (targetFacing: FacingMode, explicitDeviceId?: string) => {
      setStatus("initializing");
      setError(null);
      await openRealCamera(targetFacing, explicitDeviceId);
    },
    [openRealCamera],
  );

  const startDemoCamera = useCallback(async () => {
    const currentReq = ++requestIdRef.current;
    setStatus("initializing");
    setError(null);
    stopActiveStream();

    try {
      const handle = createDemoCameraStream();
      if (requestIdRef.current !== currentReq) {
        handle.stop();
        return;
      }
      demoHandleRef.current = handle;
      streamRef.current = handle.stream;
      setIsDemoMode(true);
      setFacingMode("user");
      setMirrored(false);
      await attachStreamToVideo(handle.stream);
      if (requestIdRef.current !== currentReq) return;
      setStatus("ready");
    } catch (err) {
      if (requestIdRef.current !== currentReq) return;
      setStatus("error");
      setError(classifyCameraError(err));
    }
  }, [attachStreamToVideo, stopActiveStream]);

  const switchCamera = useCallback(async () => {
    if (isDemoMode) {
      const nextFacing: FacingMode = facingMode === "user" ? "environment" : "user";
      setFacingMode(nextFacing);
      setMirrored(nextFacing === "user");
      return;
    }

    const nextFacing: FacingMode = facingMode === "user" ? "environment" : "user";

    const devices = deviceIdsRef.current;
    const isLikelyMobile =
      typeof navigator !== "undefined" && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

    if (!isLikelyMobile && devices.length > 1) {
      const nextIdx = (activeDeviceIdxRef.current + 1) % devices.length;
      activeDeviceIdxRef.current = nextIdx;
      await startRealCamera(nextFacing, devices[nextIdx]);
      return;
    }

    await startRealCamera(nextFacing);
  }, [facingMode, isDemoMode, startRealCamera]);

  const toggleMirror = useCallback(() => {
    setMirrored((prev) => !prev);
  }, []);

  const retryCamera = useCallback(() => {
    void startRealCamera(facingMode);
  }, [facingMode, startRealCamera]);

  const reattachVideo = useCallback(() => {
    const stream = streamRef.current;
    const video = videoRef.current;
    if (!stream || !video) return;
    if (video.srcObject !== stream) {
      void attachStreamToVideo(stream);
    } else if (video.paused) {
      void video.play().catch(() => {
        // Ignore autoplay race
      });
    }
  }, [attachStreamToVideo, videoRef]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) {
        void openRealCamera("user");
      }
    });
    return () => {
      active = false;
      requestIdRef.current += 1;
      stopActiveStream();
    };
  }, [openRealCamera, stopActiveStream]);

  return {
    state: {
      status,
      error,
      facingMode,
      mirrored,
      hasMultipleCameras: hasMultipleCameras || isDemoMode,
      isDemoMode,
      streamWidth: streamSize.width,
      streamHeight: streamSize.height,
    } satisfies CameraState,
    switchCamera,
    toggleMirror,
    retryCamera,
    startDemoCamera,
    reattachVideo,
  };
}
