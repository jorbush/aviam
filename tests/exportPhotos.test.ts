import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import {
  buildPhotoFilename,
  buildPhotosZipBytes,
  formatSessionTimestamp,
  getKeptPhotos,
} from "../src/lib/exportPhotos";
import type { CapturedPhoto } from "../src/types";

function makeMockPhoto(index: number, kept: boolean, content: string): CapturedPhoto {
  return {
    id: `photo-${index}`,
    index,
    blob: new Blob([content], { type: "image/jpeg" }),
    url: `blob:mock-${index}`,
    width: 1280,
    height: 960,
    capturedAt: new Date(2026, 11, 25, 18, 30, 5).getTime(),
    aspectRatio: "4:3",
    kept,
  };
}

describe("exportPhotos", () => {
  it("formats session timestamps and zero-padded filenames consistently", () => {
    const date = new Date(2026, 0, 9, 7, 5, 4);
    expect(formatSessionTimestamp(date)).toBe("20260109-070504");

    const photo = makeMockPhoto(3, true, "img-3");
    expect(buildPhotoFilename(photo, "20261225-183005")).toBe("aviam-20261225-183005-03.jpg");
  });

  it("filters kept photos accurately", () => {
    const photos = [
      makeMockPhoto(1, true, "one"),
      makeMockPhoto(2, false, "two"),
      makeMockPhoto(3, true, "three"),
    ];
    expect(getKeptPhotos(photos).map((p) => p.index)).toEqual([1, 3]);
  });

  it("bundles photos into a valid ZIP archive preserving exact bytes", async () => {
    const photos = [makeMockPhoto(1, true, "jpeg-bytes-1"), makeMockPhoto(2, true, "jpeg-bytes-2")];
    const zipBytes = await buildPhotosZipBytes(photos, "20261225-183005");
    const unzipped = unzipSync(zipBytes);

    expect(Object.keys(unzipped).sort()).toEqual([
      "aviam-20261225-183005-01.jpg",
      "aviam-20261225-183005-02.jpg",
    ]);

    const decoder = new TextDecoder();
    expect(decoder.decode(unzipped["aviam-20261225-183005-01.jpg"])).toBe("jpeg-bytes-1");
    expect(decoder.decode(unzipped["aviam-20261225-183005-02.jpg"])).toBe("jpeg-bytes-2");
  });

  it("throws when attempting to create a ZIP from zero photos", async () => {
    await expect(buildPhotosZipBytes([])).rejects.toThrow("No photos selected");
  });
});
