import { describe, expect, it, vi, afterEach } from "vitest";
import { CommandError, isNative } from "@/services/api";

/**
 * Stage-2 style tests: they verify the *contract* between the frontend and the
 * native layer without a native layer present.
 *
 * The most important property tested here is the honesty rule: when the backend is
 * absent, every command must reject with `unsupported`. It must never resolve with
 * fabricated data.
 */

afterEach(() => {
  vi.unstubAllGlobals();
  delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
});

describe("isNative", () => {
  it("is false in a plain browser", () => {
    expect(isNative()).toBe(false);
  });

  it("is true when the Tauri internals marker is present", () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    expect(isNative()).toBe(true);
  });
});

describe("commands without a backend", () => {
  it("rejects with an unsupported error instead of returning fake data", async () => {
    const api = await import("@/services/api");
    const calls = [
      () => api.hardwareSnapshot(),
      () => api.launcherScan(),
      () => api.performanceSnapshot(),
      () => api.graphicsRead(),
      () => api.modsList(),
      () => api.networkDiagnose(),
      () => api.diagnosticsReport(),
    ];

    for (const call of calls) {
      await expect(call()).rejects.toBeInstanceOf(CommandError);
      await expect(call()).rejects.toMatchObject({ code: "unsupported" });
    }
  });

  it("includes the command name and a remediation hint in the message", async () => {
    const api = await import("@/services/api");
    try {
      await api.performanceSnapshot();
      expect.fail("should have thrown");
    } catch (e) {
      const err = e as CommandError;
      expect(err.message).toContain("performance_snapshot");
      expect(err.message).toContain("desktop app");
    }
  });
});

describe("error normalisation", () => {
  it("preserves a structured error from Rust", async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {
      invoke: vi.fn().mockRejectedValue({ code: "not_found", message: "Roblox is not installed" }),
    };

    const api = await import("@/services/api");
    await expect(api.launcherScan()).rejects.toMatchObject({
      code: "not_found",
      message: "Roblox is not installed",
    });
  });

  it("wraps an unstructured failure as an internal error", async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {
      invoke: vi.fn().mockRejectedValue(new Error("boom")),
    };

    const api = await import("@/services/api");
    await expect(api.hardwareSnapshot()).rejects.toMatchObject({ code: "internal", message: "boom" });
  });

  it("passes the version guid through to the launcher command", async () => {
    const invoke = vi.fn().mockResolvedValue({ launched: true, pid: 1234, exe: "x.exe", args: [] });
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = { invoke };

    const api = await import("@/services/api");
    await api.launcherLaunch("version-abc", "player");

    // The Tauri invoke signature is (cmd, args, options) — options is undefined
    // here, so we assert on the first two positions rather than the whole tuple.
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke.mock.calls[0]?.[0]).toBe("launcher_launch");
    expect(invoke.mock.calls[0]?.[1]).toEqual({
      versionGuid: "version-abc",
      target: "player",
    });
  });
});
