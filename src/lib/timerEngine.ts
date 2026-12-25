import type { TimerConfig, TimerPhase, TimerSnapshot } from "../types";

export interface TimerClock {
  now: () => number;
  schedule: (cb: () => void) => number;
  cancel: (id: number) => void;
}

export interface TimerCallbacks {
  onStateChange: (snapshot: TimerSnapshot) => void;
  onCountdownTick: (secondsLeft: number, phase: "initial_countdown" | "interval_countdown") => void;
  onCapture: (shotIndex: number, totalShots: number) => Promise<void> | void;
  onComplete: () => void;
  onCancel: () => void;
}

const defaultClock: TimerClock = {
  now: () => performance.now(),
  schedule: (cb) => {
    if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
      return window.requestAnimationFrame(cb);
    }
    return globalThis.setTimeout(cb, 16) as unknown as number;
  },
  cancel: (id) => {
    if (typeof window !== "undefined" && typeof window.cancelAnimationFrame === "function") {
      window.cancelAnimationFrame(id);
      return;
    }
    globalThis.clearTimeout(id);
  },
};

export function createIdleSnapshot(totalShots = 0): TimerSnapshot {
  return {
    phase: "idle",
    remainingMs: 0,
    totalPhaseMs: 0,
    shotIndex: 0,
    totalShots,
  };
}

/**
 * Drift-compensated multi-shot countdown controller.
 * Uses monotonic timestamps rather than fixed interval steps so capture latency never causes skew.
 */
export class MultiShotTimerEngine {
  private readonly config: TimerConfig;
  private readonly callbacks: TimerCallbacks;
  private readonly clock: TimerClock;

  private running = false;
  private cancelled = false;
  private activeHandle: number | null = null;
  private resolveWait: (() => void) | null = null;

  constructor(config: TimerConfig, callbacks: TimerCallbacks, clock: TimerClock = defaultClock) {
    this.config = {
      initialDelaySec: Math.max(0, config.initialDelaySec),
      photoCount: Math.max(1, Math.round(config.photoCount)),
      intervalSec: Math.max(0, config.intervalSec),
    };
    this.callbacks = callbacks;
    this.clock = clock;
  }

  public isRunning(): boolean {
    return this.running;
  }

  public async start(): Promise<void> {
    if (this.running) return;
    this.running = true;
    this.cancelled = false;

    const { initialDelaySec, photoCount, intervalSec } = this.config;

    try {
      if (initialDelaySec > 0) {
        await this.runCountdown(initialDelaySec * 1000, "initial_countdown", 0);
      }

      for (let shot = 1; shot <= photoCount; shot += 1) {
        if (this.cancelled) return;

        this.emit({
          phase: "capturing",
          remainingMs: 0,
          totalPhaseMs: 0,
          shotIndex: shot,
          totalShots: photoCount,
        });

        await this.callbacks.onCapture(shot, photoCount);

        if (this.cancelled) return;

        if (shot < photoCount && intervalSec > 0) {
          await this.runCountdown(intervalSec * 1000, "interval_countdown", shot);
        }
      }

      if (!this.cancelled) {
        this.running = false;
        this.emit(createIdleSnapshot(photoCount));
        this.callbacks.onComplete();
      }
    } catch (error) {
      this.running = false;
      this.clearScheduledFrame();
      this.emit(createIdleSnapshot(photoCount));
      throw error;
    }
  }

  public cancel(): void {
    if (!this.running) return;
    this.cancelled = true;
    this.running = false;
    this.clearScheduledFrame();

    if (this.resolveWait) {
      const done = this.resolveWait;
      this.resolveWait = null;
      done();
    }

    this.emit(createIdleSnapshot(this.config.photoCount));
    this.callbacks.onCancel();
  }

  private emit(snapshot: TimerSnapshot): void {
    this.callbacks.onStateChange(snapshot);
  }

  private clearScheduledFrame(): void {
    if (this.activeHandle !== null) {
      this.clock.cancel(this.activeHandle);
      this.activeHandle = null;
    }
  }

  private runCountdown(
    durationMs: number,
    phase: Extract<TimerPhase, "initial_countdown" | "interval_countdown">,
    shotIndex: number,
  ): Promise<void> {
    return new Promise<void>((resolve) => {
      if (this.cancelled || durationMs <= 0) {
        resolve();
        return;
      }

      this.resolveWait = resolve;
      const startTime = this.clock.now();
      const targetTime = startTime + durationMs;
      const shouldEmitTicks = durationMs >= 1000;
      let lastTickSecond = Number.POSITIVE_INFINITY;

      const step = () => {
        this.activeHandle = null;
        if (this.cancelled) {
          this.resolveWait = null;
          resolve();
          return;
        }

        const remainingMs = Math.max(0, targetTime - this.clock.now());
        this.emit({
          phase,
          remainingMs,
          totalPhaseMs: durationMs,
          shotIndex,
          totalShots: this.config.photoCount,
        });

        if (remainingMs <= 0) {
          this.resolveWait = null;
          resolve();
          return;
        }

        if (shouldEmitTicks) {
          const secondsLeft = Math.ceil(remainingMs / 1000);
          if (secondsLeft < lastTickSecond && secondsLeft >= 1) {
            lastTickSecond = secondsLeft;
            this.callbacks.onCountdownTick(secondsLeft, phase);
          }
        }

        this.activeHandle = this.clock.schedule(step);
      };

      step();
    });
  }
}
