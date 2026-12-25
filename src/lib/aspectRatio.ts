import type { AspectRatio } from "../types";

export const ASPECT_RATIOS: readonly AspectRatio[] = ["4:3", "1:1", "16:9"];

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * Returns the numeric width/height ratio matching the sensor's orientation.
 * On portrait sensors (e.g. mobile phones held upright), 4:3 frames as 3:4 and 16:9 as 9:16.
 */
export function getEffectiveAspectRatio(
  aspectRatio: AspectRatio,
  sourceWidth: number,
  sourceHeight: number,
): number {
  const isPortrait = sourceHeight > sourceWidth;

  switch (aspectRatio) {
    case "1:1":
      return 1;
    case "4:3":
      return isPortrait ? 3 / 4 : 4 / 3;
    case "16:9":
      return isPortrait ? 9 / 16 : 16 / 9;
  }
}

/**
 * Computes the largest centered crop rectangle inside the source frame matching the target aspect ratio.
 */
export function computeCropRect(
  sourceWidth: number,
  sourceHeight: number,
  aspectRatio: AspectRatio,
): CropRect {
  if (sourceWidth <= 0 || sourceHeight <= 0) {
    return { sx: 0, sy: 0, sw: 0, sh: 0 };
  }

  const targetRatio = getEffectiveAspectRatio(aspectRatio, sourceWidth, sourceHeight);
  const sourceRatio = sourceWidth / sourceHeight;

  let sw: number;
  let sh: number;

  if (sourceRatio > targetRatio) {
    // Source is wider than target -> crop horizontally
    sh = sourceHeight;
    sw = Math.round(sourceHeight * targetRatio);
  } else {
    // Source is taller than target -> crop vertically
    sw = sourceWidth;
    sh = Math.round(sourceWidth / targetRatio);
  }

  sw = Math.max(1, Math.min(sourceWidth, sw));
  sh = Math.max(1, Math.min(sourceHeight, sh));

  const sx = Math.floor((sourceWidth - sw) / 2);
  const sy = Math.floor((sourceHeight - sh) / 2);

  return { sx, sy, sw, sh };
}

export function getNextAspectRatio(current: AspectRatio): AspectRatio {
  const idx = ASPECT_RATIOS.indexOf(current);
  return ASPECT_RATIOS[(idx + 1) % ASPECT_RATIOS.length];
}
