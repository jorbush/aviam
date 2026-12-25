import { zipSync } from "fflate";
import type { CapturedPhoto } from "../types";

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatSessionTimestamp(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = pad2(date.getMonth() + 1);
  const dd = pad2(date.getDate());
  const hh = pad2(date.getHours());
  const min = pad2(date.getMinutes());
  const sec = pad2(date.getSeconds());
  return `${yyyy}${mm}${dd}-${hh}${min}${sec}`;
}

export function buildPhotoFilename(
  photo: Pick<CapturedPhoto, "index" | "capturedAt">,
  sessionStamp?: string,
): string {
  const stamp = sessionStamp ?? formatSessionTimestamp(new Date(photo.capturedAt));
  return `aviam-${stamp}-${pad2(photo.index)}.jpg`;
}

export function getKeptPhotos(photos: readonly CapturedPhoto[]): CapturedPhoto[] {
  return photos.filter((photo) => photo.kept);
}

async function blobToUint8Array(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === "function") {
    return new Uint8Array(await blob.arrayBuffer());
  }
  return new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(new Uint8Array(reader.result));
      } else {
        reject(new Error("Could not read photo bytes."));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error("FileReader failed."));
    reader.readAsArrayBuffer(blob);
  });
}

export async function buildPhotosZipBytes(
  photos: readonly CapturedPhoto[],
  sessionStamp?: string,
): Promise<Uint8Array> {
  if (photos.length === 0) {
    throw new Error("No photos selected for ZIP export.");
  }

  const stamp = sessionStamp ?? formatSessionTimestamp(new Date(photos[0].capturedAt));
  const entries: Record<string, Uint8Array> = {};

  for (const photo of photos) {
    const filename = buildPhotoFilename(photo, stamp);
    entries[filename] = await blobToUint8Array(photo.blob);
  }

  // JPEGs are already compressed; store mode (level: 0) is instant and avoids wasted CPU.
  return zipSync(entries, { level: 0 });
}

export function photosToFiles(photos: readonly CapturedPhoto[], sessionStamp?: string): File[] {
  if (photos.length === 0) return [];
  const stamp = sessionStamp ?? formatSessionTimestamp(new Date(photos[0].capturedAt));
  return photos.map(
    (photo) =>
      new File([photo.blob], buildPhotoFilename(photo, stamp), {
        type: photo.blob.type || "image/jpeg",
        lastModified: photo.capturedAt,
      }),
  );
}

export function canNativeShareFiles(photos: readonly CapturedPhoto[]): boolean {
  if (
    photos.length === 0 ||
    typeof navigator === "undefined" ||
    typeof navigator.share !== "function" ||
    typeof navigator.canShare !== "function" ||
    typeof File === "undefined"
  ) {
    return false;
  }

  try {
    const files = photosToFiles(photos);
    return navigator.canShare({ files });
  } catch {
    return false;
  }
}

export async function sharePhotosNative(photos: readonly CapturedPhoto[]): Promise<boolean> {
  if (!canNativeShareFiles(photos)) return false;
  const files = photosToFiles(photos);
  try {
    await navigator.share({
      title: `aviam (${files.length} ${files.length === 1 ? "photo" : "photos"})`,
      files,
    });
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return false;
    }
    throw error;
  }
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSinglePhoto(photo: CapturedPhoto, sessionStamp?: string): void {
  triggerBlobDownload(photo.blob, buildPhotoFilename(photo, sessionStamp));
}

export async function downloadPhotosIndividually(photos: readonly CapturedPhoto[]): Promise<void> {
  if (photos.length === 0) return;
  const stamp = formatSessionTimestamp(new Date(photos[0].capturedAt));

  for (let i = 0; i < photos.length; i += 1) {
    downloadSinglePhoto(photos[i], stamp);
    if (i < photos.length - 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 180));
    }
  }
}

export async function downloadPhotosAsZip(photos: readonly CapturedPhoto[]): Promise<void> {
  if (photos.length === 0) return;
  const stamp = formatSessionTimestamp(new Date(photos[0].capturedAt));
  const bytes = await buildPhotosZipBytes(photos, stamp);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const zipBlob = new Blob([copy.buffer], { type: "application/zip" });
  triggerBlobDownload(zipBlob, `aviam-${stamp}.zip`);
}
