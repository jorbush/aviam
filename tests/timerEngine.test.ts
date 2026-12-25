import { describe, expect, it, vi } from "vitest";
import { MultiShotTimerEngine, type TimerClock } from "../src/lib/timerEngine";
import type { TimerSnapshot } from "../src/types";

class ManualClock implements TimerClock {
  private currentMs = 0;
  private nextId = 1;
  private tasks = new Map<number, () => void>();

  public now = () => this.currentMs;

  public schedule = (cb: () => void) => {
    const id = this.nextId++;
    this.tasks.set(id, cb);
    return id;
  };

  public cancel = (id: number) => {
    this.tasks.delete(id);
  };

  public advance(ms: number) {
    this.currentMs += ms;
    const queued = [...this.tasks.entries()];
    this.tasks.clear();
    for (const [, cb] of queued) {
      cb();
    }
  }
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

describe("MultiShotTimerEngine", () => {
  it("runs initial delay, captures all photos with intervals, and fires each second tick once", async () => {
    const clock = new ManualClock();
    const ticks: Array<{ sec: number; phase: string }> = [];
    const captures: number[] = [];
    const snapshots: TimerSnapshot[] = [];
    const onComplete = vi.fn();
    const onCancel = vi.fn();

    const engine = new MultiShotTimerEngine(
      { initialDelaySec: 3, photoCount: 3, intervalSec: 2 },
      {
        onStateChange: (s) => snapshots.push(s),
        onCountdownTick: (sec, phase) => ticks.push({ sec, phase }),
        onCapture: async (shot) => {
          captures.push(shot);
        },
        onComplete,
        onCancel,
      },
      clock,
    );

    const runPromise = engine.start();

    // Immediately ticks "3" on start
    expect(ticks).toEqual([{ sec: 3, phase: "initial_countdown" }]);

    // Step in 250ms frames through the 3s initial delay
    for (let i = 0; i < 12; i += 1) {
      clock.advance(250);
    }
    await flushMicrotasks();

    expect(captures).toEqual([1]);
    expect(ticks).toEqual([
      { sec: 3, phase: "initial_countdown" },
      { sec: 2, phase: "initial_countdown" },
      { sec: 1, phase: "initial_countdown" },
      { sec: 2, phase: "interval_countdown" },
    ]);

    // Step through 2s interval -> shot 2
    for (let i = 0; i < 8; i += 1) {
      clock.advance(250);
    }
    await flushMicrotasks();
    expect(captures).toEqual([1, 2]);

    // Step through final 2s interval -> shot 3 + complete
    for (let i = 0; i < 8; i += 1) {
      clock.advance(250);
    }
    await runPromise;

    expect(captures).toEqual([1, 2, 3]);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
    expect(snapshots[snapshots.length - 1]?.phase).toBe("idle");
  });

  it("supports 0s delay and 1 photo without running countdowns", async () => {
    const clock = new ManualClock();
    const onCountdownTick = vi.fn();
    const onCapture = vi.fn();
    const onComplete = vi.fn();

    const engine = new MultiShotTimerEngine(
      { initialDelaySec: 0, photoCount: 1, intervalSec: 3 },
      {
        onStateChange: () => {},
        onCountdownTick,
        onCapture,
        onComplete,
        onCancel: () => {},
      },
      clock,
    );

    await engine.start();

    expect(onCountdownTick).not.toHaveBeenCalled();
    expect(onCapture).toHaveBeenCalledTimes(1);
    expect(onCapture).toHaveBeenCalledWith(1, 1);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("cancels cleanly mid-sequence without taking remaining shots", async () => {
    const clock = new ManualClock();
    const captures: number[] = [];
    const onComplete = vi.fn();
    const onCancel = vi.fn();

    const engine = new MultiShotTimerEngine(
      { initialDelaySec: 1, photoCount: 4, intervalSec: 2 },
      {
        onStateChange: () => {},
        onCountdownTick: () => {},
        onCapture: async (shot) => {
          captures.push(shot);
        },
        onComplete,
        onCancel,
      },
      clock,
    );

    const runPromise = engine.start();
    clock.advance(1000);
    await flushMicrotasks();
    expect(captures).toEqual([1]);

    // Cancel during interval before shot 2
    clock.advance(500);
    engine.cancel();
    await runPromise;

    expect(captures).toEqual([1]);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onComplete).not.toHaveBeenCalled();
    expect(engine.isRunning()).toBe(false);
  });

  it("skips whole-second countdown ticks for sub-second rapid intervals", async () => {
    const clock = new ManualClock();
    const ticks: number[] = [];
    const captures: number[] = [];

    const engine = new MultiShotTimerEngine(
      { initialDelaySec: 0, photoCount: 2, intervalSec: 0.5 },
      {
        onStateChange: () => {},
        onCountdownTick: (sec) => ticks.push(sec),
        onCapture: async (shot) => {
          captures.push(shot);
        },
        onComplete: () => {},
        onCancel: () => {},
      },
      clock,
    );

    const runPromise = engine.start();
    await flushMicrotasks();
    clock.advance(500);
    await runPromise;

    expect(captures).toEqual([1, 2]);
    expect(ticks).toEqual([]);
  });
});
