import { describe, expect, it } from "vitest";
import {
  formatDuration,
  formatMb,
  formatMetric,
  jitterLevel,
  loadLevel,
  timeAgo,
} from "../format";

describe("formatMetric", () => {
  it("rounds to the requested precision", () => {
    expect(formatMetric(12.3456, 2)).toBe("12.35");
    expect(formatMetric(12.3456, 0)).toBe("12");
  });

  it("adds thousands separators", () => {
    expect(formatMetric(1_234_567, 0)).toBe("1,234,567");
  });

  it("returns an em dash for non-finite input rather than printing NaN", () => {
    expect(formatMetric(Number.NaN)).toBe("—");
    expect(formatMetric(Number.POSITIVE_INFINITY)).toBe("—");
  });

  it("keeps negative values intact", () => {
    expect(formatMetric(-5, 0)).toBe("-5");
  });
});

describe("formatMb", () => {
  it("renders megabytes below one gigabyte", () => {
    expect(formatMb(512)).toBe("512 MB");
  });

  it("renders gigabytes at and above 1024 MB with two decimals", () => {
    expect(formatMb(1024)).toBe("1.00 GB");
    expect(formatMb(1536)).toBe("1.50 GB");
  });

  it("rounds MB to a whole number", () => {
    expect(formatMb(512.7)).toBe("513 MB");
  });

  it("returns a dash for null, undefined and negative values", () => {
    expect(formatMb(null)).toBe("—");
    expect(formatMb(undefined)).toBe("—");
    expect(formatMb(-1)).toBe("—");
    expect(formatMb(Number.NaN)).toBe("—");
  });
});

describe("formatDuration", () => {
  it("renders sub-second values as milliseconds", () => {
    expect(formatDuration(450)).toBe("450 ms");
  });

  it("renders seconds with one decimal", () => {
    expect(formatDuration(2500)).toBe("2.5 s");
  });

  it("renders minutes and seconds", () => {
    expect(formatDuration(90_000)).toBe("1m 30s");
  });

  it("renders hours and minutes", () => {
    expect(formatDuration(3_700_000)).toBe("1h 1m");
  });

  it("handles null and negative input", () => {
    expect(formatDuration(null)).toBe("—");
    expect(formatDuration(-5)).toBe("—");
  });
});

describe("timeAgo", () => {
  const now = new Date("2026-12-08T12:00:00Z");

  it("describes the recent past", () => {
    expect(timeAgo("2026-12-08T11:59:30Z", now)).toBe("just now");
    expect(timeAgo("2026-12-08T11:59:00Z", now)).toBe("1 minute ago");
    expect(timeAgo("2026-12-08T11:55:00Z", now)).toBe("5 minutes ago");
  });

  it("describes hours", () => {
    expect(timeAgo("2026-12-08T11:00:00Z", now)).toBe("1 hour ago");
    expect(timeAgo("2026-12-08T09:00:00Z", now)).toBe("3 hours ago");
  });

  it("describes days and yesterday", () => {
    expect(timeAgo("2026-12-07T12:00:00Z", now)).toBe("yesterday");
    expect(timeAgo("2026-12-05T12:00:00Z", now)).toBe("3 days ago");
  });

  it("does not produce a negative duration for future timestamps", () => {
    expect(timeAgo("2026-12-08T13:00:00Z", now)).toBe("just now");
  });

  it("returns 'unknown' for an unparseable date", () => {
    expect(timeAgo("not-a-date", now)).toBe("unknown");
  });
});

describe("loadLevel", () => {
  it("classifies boundaries", () => {
    expect(loadLevel(0)).toBe("idle");
    expect(loadLevel(0.5)).toBe("idle");
    expect(loadLevel(1)).toBe("ok");
    expect(loadLevel(69)).toBe("ok");
    expect(loadLevel(70)).toBe("warn");
    expect(loadLevel(89)).toBe("warn");
    expect(loadLevel(90)).toBe("bad");
    expect(loadLevel(100)).toBe("bad");
  });

  it("treats a missing measurement as idle, not as a number", () => {
    expect(loadLevel(null)).toBe("idle");
    expect(loadLevel(undefined)).toBe("idle");
    expect(loadLevel(Number.NaN)).toBe("idle");
  });
});

describe("jitterLevel", () => {
  it("applies the documented thresholds", () => {
    expect(jitterLevel(0)).toBe("ok");
    expect(jitterLevel(14.9)).toBe("ok");
    expect(jitterLevel(15)).toBe("warn");
    expect(jitterLevel(39.9)).toBe("warn");
    expect(jitterLevel(40)).toBe("bad");
  });

  it("does not classify an unmeasured jitter", () => {
    expect(jitterLevel(null)).toBe("idle");
  });
});
