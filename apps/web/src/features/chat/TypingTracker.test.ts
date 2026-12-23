// application/typing-tracker.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TypingTracker } from "./TypingTracker";

describe("TypingTracker", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("meldet einen neuen Tipper nur einmal", () => {
    const onChange = vi.fn();
    const tracker = new TypingTracker(onChange, 4000);

    tracker.touch("u1", "Anna");
    tracker.touch("u1", "Anna");

    expect(onChange).toHaveBeenCalledExactlyOnceWith(["Anna"]);
  });

  it("läuft nach der TTL ab", () => {
    const onChange = vi.fn();
    const tracker = new TypingTracker(onChange, 4000);
    tracker.touch("u1", "Anna");

    vi.advanceTimersByTime(4000);

    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it("verlängert die TTL bei erneutem touch", () => {
    const onChange = vi.fn();
    const tracker = new TypingTracker(onChange, 4000);

    tracker.touch("u1", "Anna");
    vi.advanceTimersByTime(3000);
    tracker.touch("u1", "Anna");
    vi.advanceTimersByTime(3000);
    expect(onChange).toHaveBeenCalledTimes(1); // noch aktiv

    vi.advanceTimersByTime(1000);
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it("führt mehrere Tipper", () => {
    const onChange = vi.fn();
    const tracker = new TypingTracker(onChange);

    tracker.touch("u1", "Anna");
    tracker.touch("u2", "Ben");

    expect(onChange).toHaveBeenLastCalledWith(["Anna", "Ben"]);
  });

  it("clear entfernt sofort und ist idempotent", () => {
    const onChange = vi.fn();
    const tracker = new TypingTracker(onChange);
    tracker.touch("u1", "Anna");

    tracker.clear("u1");
    tracker.clear("u1");

    expect(onChange).toHaveBeenCalledTimes(2); // touch + ein clear
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it("dispose stoppt alle Timer", () => {
    const onChange = vi.fn();
    const tracker = new TypingTracker(onChange, 4000);
    tracker.touch("u1", "Anna");

    tracker.dispose();
    vi.advanceTimersByTime(10_000);

    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
