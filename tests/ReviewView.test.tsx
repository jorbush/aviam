import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { ReviewView } from "../src/components/ReviewView";
import type { CapturedPhoto } from "../src/types";

function createTestPhotos(): CapturedPhoto[] {
  return [1, 2, 3].map((index) => ({
    id: `shot-${index}`,
    index,
    blob: new Blob([`photo-${index}`], { type: "image/jpeg" }),
    url: `blob:test-photo-${index}`,
    width: 1280,
    height: 960,
    capturedAt: 1766680000000 + index * 1000,
    aspectRatio: "4:3",
    kept: true,
  }));
}

function ReviewHarness({ onBack = () => {} }: { onBack?: () => void }) {
  const [photos, setPhotos] = useState<CapturedPhoto[]>(() => createTestPhotos());

  return (
    <ReviewView
      photos={photos}
      onToggleKept={(id) =>
        setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, kept: !p.kept } : p)))
      }
      onSetAllKept={(kept) => setPhotos((prev) => prev.map((p) => ({ ...p, kept })))}
      onBackToCamera={onBack}
    />
  );
}

describe("ReviewView", () => {
  it("displays captured photos and updates kept count when discarding or restoring shots", () => {
    render(<ReviewHarness />);

    expect(screen.getByText("3 of 3 kept")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Save 3 Photos/i })).toBeEnabled();

    // Discard shot 1
    fireEvent.click(screen.getByRole("button", { name: /Discard shot/i }));
    expect(screen.getByText("2 of 3 kept")).toBeInTheDocument();
    expect(screen.getByText("Discarded")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Save 2 Photos/i })).toBeEnabled();

    // Restore shot 1
    fireEvent.click(screen.getByRole("button", { name: /Restore shot/i }));
    expect(screen.getByText("3 of 3 kept")).toBeInTheDocument();
  });

  it("navigates across shots via filmstrip and disables export when all shots are discarded", () => {
    render(<ReviewHarness />);

    // Select shot 2 from filmstrip
    fireEvent.click(screen.getByAltText("Thumbnail 2"));
    expect(screen.getByAltText("Captured photo 2")).toBeInTheDocument();

    // Discard all
    fireEvent.click(screen.getByRole("button", { name: /Discard all/i }));
    expect(screen.getByText("0 of 3 kept")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Select photos to save/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /ZIP/i })).toBeDisabled();

    // Keep all again
    fireEvent.click(screen.getByRole("button", { name: /Keep all/i }));
    expect(screen.getByText("3 of 3 kept")).toBeInTheDocument();
  });

  it("invokes onBackToCamera when clicking the Camera button", () => {
    const onBack = vi.fn();
    render(<ReviewHarness onBack={onBack} />);

    fireEvent.click(screen.getByRole("button", { name: /Camera/i }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
