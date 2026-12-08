/**
 * Mirrors of the Rust DTOs in `kstrap/src-tauri/src/`.
 *
 * RULE: every field here must exist in the corresponding Rust struct with the
 * same name and compatible type. The Rust side uses
 * `#[serde(rename_all = "snake_case")]` on enums, so values are snake_case strings.
 *
 * A measurement that could not be taken is `null`, never `0`. The UI renders
 * null as "Unavailable" — see components/MetricValue.tsx.
 */

// ---------------------------------------------------------------- errors

export type ErrorCode =
  | "not_found"
  | "permission_denied"
  | "unsupported"
  | "invalid_input"
  | "io"
  | "integrity"
  | "internal";

export interface KStrapError {
  code: ErrorCode;
  message: string;
}

// ---------------------------------------------------------------- hardware

export type StorageKind = "ssd" | "hdd" | "unknown";

export interface CpuInfo {
  brand: string;
  physical_cores: number | null;
  logical_cores: number;
  base_mhz: number | null;
}

export interface GpuInfo {
  name: string;
  /** null when the driver/WMI does not expose it. Never guessed. */
  vram_mb: number | null;
  driver_version: string | null;
}

export interface MemoryInfo {
  total_mb: number;
  available_mb: number;
}

export interface DiskInfo {
  mount: string;
  total_gb: number;
  free_gb: number;
  kind: StorageKind;
}

export interface OsInfo {
  name: string;
  version: string;
  build: string;
  architecture: string;
}

export type HardwareTier = "potato" | "low_end" | "balanced" | "quality";

export interface HardwareSnapshot {
  cpu: CpuInfo;
  gpus: GpuInfo[];
  memory: MemoryInfo;
  disks: DiskInfo[];
  os: OsInfo;
  /** Derived recommendation, with the reasoning that produced it. */
  tier: HardwareTier;
  tier_reasons: string[];
  sampled_at: string;
}

// ---------------------------------------------------------------- launcher

export type GameTarget = "player" | "studio";

export interface RobloxInstall {
  /** The version-guid directory name, e.g. "version-abc123". */
  version_guid: string;
  install_dir: string;
  player_exe: string | null;
  studio_exe: string | null;
  /** Version read from the exe's file version info, if available. */
  file_version: string | null;
  is_default_channel: boolean;
  size_mb: number | null;
}

export interface HealthCheck {
  id: string;
  label: string;
  status: "ok" | "warn" | "fail";
  detail: string;
}

export interface SnapshotInfo {
  id: number | null;
  created_at: string;
  label: string;
  entries: {
    target: string;
    backup: string;
    sha256: string;
    existed_before: boolean;
  }[];
}

export interface LaunchResult {
  launched: boolean;
  pid: number | null;
  exe: string;
  /** Arguments actually passed — shown to the user, never a shell string. */
  args: string[];
}

export interface LaunchHistoryEntry {
  id: number;
  started_at: string;
  ended_at: string | null;
  version_guid: string;
  target: GameTarget;
  exit_code: number | null;
  duration_ms: number | null;
}

// ---------------------------------------------------------------- performance

export interface ProcessStats {
  name: string;
  pid: number;
  memory_mb: number;
  cpu_pct: number;
}

export interface GpuStats {
  /** null when the driver exposes no engine counters. */
  utilization_pct: number | null;
  /** null when unavailable — integrated GPUs usually report shared memory only. */
  dedicated_mb: number | null;
}

export interface PerformanceSnapshot {
  cpu_total_pct: number;
  ram_used_mb: number;
  ram_total_mb: number;
  ram_available_mb: number;
  gpu: GpuStats | null;
  roblox: ProcessStats | null;
  top_background: ProcessStats[];
  sampled_at: string;
}

export type ProfileKind = "potato" | "low_end" | "balanced" | "quality" | "custom";

export interface OptimizationAction {
  id: string;
  label: string;
  /** What it changes, in plain language. Shown before applying. */
  description: string;
  /** Guard verdict from Rust. If false, the action cannot be toggled. */
  permitted: boolean;
  /** Why it is refused, when permitted is false. */
  refusal_reason: string | null;
  enabled: boolean;
}

export interface OptimizationProfile {
  kind: ProfileKind;
  name: string;
  summary: string;
  actions: OptimizationAction[];
}

export interface ApplyResult {
  applied: string[];
  skipped: string[];
  snapshot_id: number | null;
  /**
   * False when KStrap saved a preference but performed no system change. The UI must
   * render this differently and show `note` — reporting an unexecuted action as
   * "applied" would be a lie.
   */
  executed: boolean;
  note: string;
}

// ---------------------------------------------------------------- graphics

export type FlagVerdict = "allowed" | "not_allowed" | "studio_only" | "unknown";

export interface FlagInfo {
  name: string;
  /** "bool" | "int" | "string" — inferred from the flag prefix. */
  value_type: "bool" | "int" | "string";
  verdict: FlagVerdict;
  /** Human description of what it does, or why it is refused. */
  note: string;
  current_value: string | null;
}

export interface GraphicsSetting {
  id: string;
  label: string;
  group: "rendering" | "geometry" | "interface";
  value_type: "bool" | "int" | "enum";
  options: { value: string; label: string }[];
  current_value: string | null;
  /** Whether this control is verified to work on the detected client build. */
  confidence: "verified" | "advisory" | "unverified";
  explanation: string;
}

export interface GraphicsState {
  /** Whether %LocalAppData%\Roblox\GlobalBasicSettings_13.xml was found. */
  global_settings_found: boolean;
  /** Parsed frame cap, null when the property is absent. */
  framerate_cap: number | null;
  performance_stats_visible: boolean | null;
  settings: GraphicsSetting[];
  /** Date the FastFlag allowlist data was last verified, ISO. */
  allowlist_verified_on: string;
  /** Present when something could not be read — surfaced, not hidden. */
  warnings: string[];
}

// ---------------------------------------------------------------- network

export type DiagLayer = "gateway" | "internet" | "roblox_server";

export interface PingSample {
  sent: number;
  received: number;
  loss_pct: number;
  /** null when every probe was lost — this is a result, not an error. */
  min_ms: number | null;
  avg_ms: number | null;
  max_ms: number | null;
  jitter_ms: number | null;
}

export interface LayerResult {
  layer: DiagLayer;
  label: string;
  target: string | null;
  sample: PingSample | null;
  /** Why no sample exists, when sample is null. */
  unavailable_reason: string | null;
}

export interface DnsResult {
  resolver: string;
  name: string;
  resolved: boolean;
  ms: number | null;
  addresses: string[];
}

export interface AdapterInfo {
  name: string;
  kind: "ethernet" | "wifi" | "loopback" | "other";
  ipv4: string | null;
  gateway: string | null;
  link_speed_mbps: number | null;
}

export interface NetworkReport {
  adapters: AdapterInfo[];
  layers: LayerResult[];
  dns: DnsResult[];
  recommendations: string[];
  measured_at: string;
}

// ---------------------------------------------------------------- mods

export type ModKind = "cosmetic" | "ui_theme" | "cursor_pack" | "accessibility" | "screenshot";
export type ModTarget = "desktop_only" | "client_assets";
export type ModStatus = "available" | "installed" | "incompatible" | "blocked";

export interface SecurityAssessment {
  summary: string;
  risks: string[];
  /** True only when the mod contains no executable content and no client code. */
  passes_policy: boolean;
}

export interface ModEntry {
  slug: string;
  name: string;
  description: string;
  author: string;
  version: string;
  license: string;
  source_url: string;
  kind: ModKind;
  target: ModTarget;
  sha256: string;
  file_count: number;
  compatibility: string;
  install_hint: string;
  removal_hint: string;
  assessment: SecurityAssessment;
  status: ModStatus;
}

// ---------------------------------------------------------------- diagnostics

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogRecord {
  at: string;
  level: LogLevel;
  target: string;
  message: string;
}

export interface DiagnosticsReport {
  app_version: string;
  build_hash: string;
  platform: string;
  records: LogRecord[];
  snapshot_count: number;
  db_path: string;
}
