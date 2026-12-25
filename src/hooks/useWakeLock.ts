import { useCallback, useEffect, useRef } from "react";

/**
 * Keeps the mobile screen awake during active multi-photo countdowns when supported.
 */
export function useWakeLock() {
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  const acquire = useCallback(async () => {
    if (typeof navigator === "undefined" || !("wakeLock" in navigator) || !navigator.wakeLock) {
      return;
    }

    try {
      if (sentinelRef.current && !sentinelRef.current.released) return;
      sentinelRef.current = await navigator.wakeLock.request("screen");
    } catch {
      // Ignore unsupported or battery-saver rejections
    }
  }, []);

  const release = useCallback(async () => {
    const sentinel = sentinelRef.current;
    sentinelRef.current = null;
    if (sentinel && !sentinel.released) {
      try {
        await sentinel.release();
      } catch {
        // Ignore release errors
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      void release();
    };
  }, [release]);

  return { acquire, release };
}
