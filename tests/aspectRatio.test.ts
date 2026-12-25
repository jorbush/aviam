import { describe, expect, it } from "vitest";
import {
  computeCropRect,
  getEffectiveAspectRatio,
  getNextAspectRatio,
} from "../src/lib/aspectRatio";

describe("aspectRatio", () => {
  it("cycles through 4:3 -> 1:1 -> 16:9 -> 4:3", () => {
    expect(getNextAspectRatio("4:3")).toBe("1:1");
    expect(getNextAspectRatio("1:1")).toBe("16:9");
    expect(getNextAspectRatio("16:9")).toBe("4:3");
  });

  it("adapts effective aspect ratio to sensor orientation", () => {
    expect(getEffectiveAspectRatio("4:3", 1920, 1080)).toBeCloseTo(4 / 3);
    expect(getEffectiveAspectRatio("4:3", 1080, 1920)).toBeCloseTo(3 / 4);
    expect(getEffectiveAspectRatio("16:9", 1080, 1920)).toBeCloseTo(9 / 16);
    expect(getEffectiveAspectRatio("1:1", 1080, 1920)).toBe(1);
  });

  it("crops a landscape 16:9 sensor to centered 4:3 and 1:1 rectangles", () => {
    const crop43 = computeCropRect(1920, 1080, "4:3");
    expect(crop43).toEqual({ sx: 240, sy: 0, sw: 1440, sh: 1080 });

    const crop11 = computeCropRect(1920, 1080, "1:1");
    expect(crop11).toEqual({ sx: 420, sy: 0, sw: 1080, sh: 1080 });

    const crop169 = computeCropRect(1920, 1080, "16:9");
    expect(crop169).toEqual({ sx: 0, sy: 0, sw: 1920, sh: 1080 });
  });

  it("crops a landscape 4:3 sensor vertically for 16:9", () => {
    const crop = computeCropRect(1600, 1200, "16:9");
    expect(crop).toEqual({ sx: 0, sy: 150, sw: 1600, sh: 900 });
  });

  it("crops a portrait mobile sensor cleanly without exceeding bounds", () => {
    const crop43 = computeCropRect(1080, 1920, "4:3");
    expect(crop43).toEqual({ sx: 0, sy: 240, sw: 1080, sh: 1440 });
    expect(crop43.sx + crop43.sw).toBeLessThanOrEqual(1080);
    expect(crop43.sy + crop43.sh).toBeLessThanOrEqual(1920);
  });

  it("returns zeroes for invalid dimensions", () => {
    expect(computeCropRect(0, 1080, "4:3")).toEqual({ sx: 0, sy: 0, sw: 0, sh: 0 });
  });
});
