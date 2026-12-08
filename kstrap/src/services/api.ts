/**
 * The ONLY place in the frontend that calls into Rust.
 *
 * Two modes:
 *  - NATIVE: running inside Tauri. Every value comes from a Rust command.
 *  - PREVIEW: running in a browser (dev preview). The backend does not exist, so
 *    every metric is explicitly UNAVAILABLE. We never invent numbers — a preview
 *    that showed plausible fake CPU load would be exactly the dishonesty this
 *    project exists to avoid.
 *
 * Components never call `invoke` directly; they go through this module, which
 * normalises errors into KStrapError.
 */
import type {
  ApplyResult,
  DiagnosticsReport,
  GameTarget,
  GraphicsState,
  HardwareSnapshot,
  HealthCheck,
  LaunchHistoryEntry,
  LaunchResult,
  ModEntry,
  SnapshotInfo,
  NetworkReport,
  OptimizationProfile,
  PerformanceSnapshot,
  ProfileKind,
  RobloxInstall,
} from "@/types";

export class CommandError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "CommandError";
    this.code = code;
  }
}

export function isNative(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function normaliseError(e: unknown): CommandError {
  if (e && typeof e === "object" && "code" in e && "message" in e) {
    const err = e as { code: string; message: string };
    return new CommandError(err.code, err.message);
  }
  if (e instanceof Error) return new CommandError("internal", e.message);
  return new CommandError("internal", String(e));
}

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (!isNative()) {
    throw new CommandError(
      "unsupported",
      `The KStrap backend is not available in this environment, so "${cmd}" cannot run. ` +
        `Run the packaged desktop app to use this feature.`,
    );
  }
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    return await invoke<T>(cmd, args);
  } catch (e) {
    throw normaliseError(e);
  }
}

// ------------------------------------------------------------------ hardware

export const hardwareSnapshot = (): Promise<HardwareSnapshot> =>
  call<HardwareSnapshot>("hardware_snapshot");

// ------------------------------------------------------------------ launcher

export const launcherScan = (): Promise<RobloxInstall[]> => call<RobloxInstall[]>("launcher_scan");

export const launcherHealth = (versionGuid: string): Promise<HealthCheck[]> =>
  call<HealthCheck[]>("launcher_health", { versionGuid });

export const launcherLaunch = (versionGuid: string, target: GameTarget): Promise<LaunchResult> =>
  call<LaunchResult>("launcher_launch", { versionGuid, target });

export const launcherHistory = (limit = 20): Promise<LaunchHistoryEntry[]> =>
  call<LaunchHistoryEntry[]>("launcher_history", { limit });

// ------------------------------------------------------------------ performance

export const performanceSnapshot = (): Promise<PerformanceSnapshot> =>
  call<PerformanceSnapshot>("performance_snapshot");

export const performanceProfile = (kind: ProfileKind): Promise<OptimizationProfile> =>
  call<OptimizationProfile>("performance_profile", { kind });

export const performanceApply = (
  kind: ProfileKind,
  actionIds: string[],
): Promise<ApplyResult> => call<ApplyResult>("performance_apply", { kind, actionIds });

// ------------------------------------------------------------------ graphics

export const graphicsRead = (): Promise<GraphicsState> => call<GraphicsState>("graphics_read");

export const graphicsApply = (patch: Record<string, string>): Promise<ApplyResult> =>
  call<ApplyResult>("graphics_apply", { patch });

export const graphicsRestore = (snapshotId: number): Promise<void> =>
  call<void>("graphics_restore", { snapshotId });

// ------------------------------------------------------------------ network

export const networkAdapters = () => call<NetworkReport["adapters"]>("network_adapters");

export const networkDiagnose = (): Promise<NetworkReport> => call<NetworkReport>("network_diagnose");

// ------------------------------------------------------------------ mods

export const modsList = (): Promise<ModEntry[]> => call<ModEntry[]>("mods_list");

export const modsInstall = (slug: string): Promise<ApplyResult> =>
  call<ApplyResult>("mods_install", { slug });

export const modsUninstall = (slug: string): Promise<ApplyResult> =>
  call<ApplyResult>("mods_uninstall", { slug });

// ------------------------------------------------------------------ profiles

export const profilesList = (): Promise<OptimizationProfile[]> =>
  call<OptimizationProfile[]>("profiles_list");

export const profilesActivate = (kind: ProfileKind): Promise<ApplyResult> =>
  call<ApplyResult>("profiles_activate", { kind });

// ------------------------------------------------------------------ diagnostics

export const diagnosticsReport = (): Promise<DiagnosticsReport> =>
  call<DiagnosticsReport>("diagnostics_report");

export const diagnosticsExport = (): Promise<string> => call<string>("diagnostics_export");

export const snapshotsList = (): Promise<SnapshotInfo[]> => call<SnapshotInfo[]>("snapshots_list");

export const restoreSnapshot = (snapshotId: number): Promise<ApplyResult> =>
  call<ApplyResult>("graphics_restore", { snapshotId });
