import type { AspectRatio } from "../types";
import { computeCropRect } from "./aspectRatio";

export interface CaptureOptions {
  aspectRatio: AspectRatio;
  mirrored: boolean;
  quality?: number;
}

export interface CaptureResult {
  blob: Blob;
  url: string;
  width: number;
  height: number;
}

/**
 * Captures a full-resolution JPEG frame directly from a live `<video>` element,
 * applying the exact aspect-ratio crop and optional horizontal mirror flip.
 */
export async function captureFrameFromVideo(
  video: HTMLVideoElement,
  options: CaptureOptions,
): Promise<CaptureResult> {
  const sourceWidth = video.videoWidth;
  const sourceHeight = video.videoHeight;

  if (sourceWidth <= 0 || sourceHeight <= 0) {
    throw new Error("Camera stream is not ready for capture yet.");
  }

  const { sx, sy, sw, sh } = computeCropRect(sourceWidth, sourceHeight, options.aspectRatio);
  const canvas = document.createElement("canvas");
  canvas.width = sw;
  canvas.height = sh;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not acquire 2D canvas context for photo capture.");
  }

  ctx.save();
  if (options.mirrored) {
    ctx.translate(sw, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, sw, sh);
  ctx.restore();

  const quality = options.quality ?? 0.92;
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) {
          resolve(result);
        } else {
          reject(new Error("Failed to encode captured frame as JPEG."));
        }
      },
      "image/jpeg",
      quality,
    );
  });

  const url = URL.createObjectURL(blob);
  return { blob, url, width: sw, height: sh };
}

export interface DemoStreamHandle {
  stream: MediaStream;
  stop: () => void;
}

/**
 * Creates a clean synthetic animated camera stream for testing when hardware cameras
 * are unavailable or blocked.
 */
export function createDemoCameraStream(): DemoStreamHandle {
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 960;

  const ctx = canvas.getContext("2d");
  let frameId = 0;
  let active = true;
  const startMs = performance.now();

  const render = () => {
    if (!active || !ctx) return;

    const elapsed = (performance.now() - startMs) / 1000;
    const w = canvas.width;
    const h = canvas.height;

    // Warm darkroom studio backdrop
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 60, w * 0.5, h * 0.5, w * 0.68);
    bg.addColorStop(0, "#242220");
    bg.addColorStop(0.55, "#151518");
    bg.addColorStop(1, "#09090B");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Soft studio key light
    const lightX = w * 0.5 + Math.cos(elapsed * 0.9) * 180;
    const lightY = h * 0.46 + Math.sin(elapsed * 0.65) * 90;
    const glow = ctx.createRadialGradient(lightX, lightY, 12, lightX, lightY, 260);
    glow.addColorStop(0, "rgba(245, 166, 35, 0.34)");
    glow.addColorStop(0.5, "rgba(245, 166, 35, 0.08)");
    glow.addColorStop(1, "rgba(245, 166, 35, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Subtle calibration rings
    ctx.strokeStyle = "rgba(245, 244, 240, 0.12)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 220, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 132, 0, Math.PI * 2);
    ctx.stroke();

    // Moving subject puck so sequential shots clearly differ in review
    const subjectX = w * 0.5 + Math.sin(elapsed * 1.35) * 210;
    const subjectY = h * 0.5 + Math.cos(elapsed * 0.85) * 84;
    ctx.fillStyle = "#F5F4F0";
    ctx.beginPath();
    ctx.arc(subjectX, subjectY, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#F5A623";
    ctx.beginPath();
    ctx.arc(subjectX, subjectY, 16, 0, Math.PI * 2);
    ctx.fill();

    // Orientation marker (reveals mirror flip clearly)
    ctx.fillStyle = "rgba(237, 237, 235, 0.65)";
    ctx.font = "500 26px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "left";
    ctx.fillText("aviam · demo", 64, 88);

    const now = new Date();
    const pad = (n: number, len = 2) => String(n).padStart(len, "0");
    const stamp = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}.${pad(Math.floor(now.getMilliseconds() / 10))}`;
    ctx.fillStyle = "rgba(232, 155, 45, 0.9)";
    ctx.font = "500 32px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.fillText(stamp, w / 2, h - 80);

    frameId = window.requestAnimationFrame(render);
  };

  render();

  const stream = canvas.captureStream(30);
  const stop = () => {
    active = false;
    window.cancelAnimationFrame(frameId);
    for (const track of stream.getTracks()) {
      track.stop();
    }
  };

  return { stream, stop };
}
