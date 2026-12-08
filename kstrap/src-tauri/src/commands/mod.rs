// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! The complete command surface.
//!
//! Every command is narrow and typed. None accepts a free-form path, a URL to fetch,
//! a shell string or a raw flag name from the frontend. That is the property that
//! makes a frontend compromise non-catastrophic: even arbitrary JavaScript in the
//! WebView can only invoke the functions below, with the argument shapes they accept.

use crate::database::{self, LaunchHistoryEntry};
use crate::error::{KStrapError, Result};
use crate::graphics::{self, GraphicsState, SettingsPatch};
use crate::hardware::{self, HardwareSnapshot};
use crate::launcher::{self, GameTarget, HealthCheck, LaunchResult, RobloxInstall};
use crate::mods::{self, ModEntry};
use crate::network::{self, NetworkReport};
use crate::performance::{self, profiles, PerformanceSnapshot};
use crate::profiles::Snapshot;
use crate::security::allowlist;
use crate::AppState;
use serde::Serialize;
use tauri::State;

/// Result of an operation that may have changed something on disk.
///
/// `executed` is deliberately explicit. Several KStrap commands persist a
/// *preference* without performing a system change, because the change itself has not
/// been verified on real Windows hardware yet. Reporting those as "applied" would be
/// exactly the kind of fabrication this project exists to avoid, so the flag and the
/// accompanying `note` travel to the UI and are displayed verbatim.
#[derive(Debug, Clone, Serialize)]
pub struct ApplyResult {
    pub applied: Vec<String>,
    pub skipped: Vec<String>,
    pub snapshot_id: Option<i64>,
    pub executed: bool,
    pub note: String,
}

impl ApplyResult {
    /// Nothing was executed; the caller must tell the user why.
    fn preference_only(applied: Vec<String>, skipped: Vec<String>, note: &str) -> Self {
        Self {
            applied,
            skipped,
            snapshot_id: None,
            executed: false,
            note: note.to_string(),
        }
    }
}

// ---------------------------------------------------------------- hardware

#[tauri::command]
pub async fn hardware_snapshot(state: State<'_, AppState>) -> Result<HardwareSnapshot> {
    state.log_info("hardware", "reading hardware snapshot");
    hardware::snapshot()
}

// ---------------------------------------------------------------- launcher

#[tauri::command]
pub async fn launcher_scan(state: State<'_, AppState>) -> Result<Vec<RobloxInstall>> {
    state.log_info("launcher", "scanning for Roblox installations");
    let found = launcher::scan()?;
    state.log_info("launcher", &format!("found {} installation(s)", found.len()));
    Ok(found)
}

#[tauri::command]
pub async fn launcher_health(version_guid: String) -> Result<Vec<HealthCheck>> {
    launcher::health(&version_guid)
}

#[tauri::command]
pub async fn launcher_launch(
    state: State<'_, AppState>,
    version_guid: String,
    target: GameTarget,
) -> Result<LaunchResult> {
    // Extra validation: the guid must be a plain directory name, never a path.
    if version_guid.contains(['\\', '/', ':']) || version_guid.contains("..") {
        return Err(KStrapError::InvalidInput(
            "version identifier must be a plain directory name".into(),
        ));
    }

    let settings_file = state.client_settings_path();
    let result = launcher::launch(&version_guid, target, settings_file.as_deref())?;

    if let Ok(conn) = state.db.lock().map(|c| c) {
        let target_name = match target {
            GameTarget::Player => "player",
            GameTarget::Studio => "studio",
        };
        if let Err(e) = database::record_launch(&conn, &version_guid, target_name) {
            state.log_warn("launcher", &format!("could not record launch: {e}"));
        }
    }

    state.log_info("launcher", &format!("launched {version_guid} as {result:?}"));
    Ok(result)
}

#[tauri::command]
pub async fn launcher_history(state: State<'_, AppState>, limit: Option<u32>) -> Result<Vec<LaunchHistoryEntry>> {
    let conn = state.db.lock().map_err(|_| KStrapError::Internal("database lock poisoned".into()))?;
    database::recent_launches(&conn, limit.unwrap_or(20).clamp(1, 200))
}

// ---------------------------------------------------------------- performance

#[tauri::command]
pub async fn performance_snapshot() -> Result<PerformanceSnapshot> {
    performance::snapshot()
}

#[tauri::command]
pub async fn performance_profile(kind: profiles::ProfileKind) -> Result<profiles::OptimizationProfile> {
    Ok(profiles::build(kind))
}

#[tauri::command]
pub async fn performance_apply(
    state: State<'_, AppState>,
    kind: profiles::ProfileKind,
    action_ids: Vec<String>,
) -> Result<ApplyResult> {
    let allowed = profiles::build(kind);
    let mut applied = Vec::new();
    let mut skipped = Vec::new();

    for id in action_ids {
        let Some(action) = allowed.actions.iter().find(|a| a.id == id) else {
            // An action id that the profile does not offer is a contract violation.
            return Err(KStrapError::InvalidInput(format!(
                "'{id}' is not part of the {} profile",
                allowed.name
            )));
        };
        if !action.permitted {
            skipped.push(id);
            continue;
        }
        applied.push(id);
    }

    // The execution half of each action is not implemented in this milestone: it must
    // be verified against real Windows hardware before it is allowed to touch a
    // user's machine. We record the selection and say plainly that nothing ran.
    state.log_info("performance", &format!("profile {} selected: {:?}", allowed.name, applied));

    Ok(ApplyResult::preference_only(
        applied,
        skipped,
        "Saved as your selected profile. KStrap has not changed anything on your system yet — \
         the execution stage for these actions is not enabled in this build.",
    ))
}

// ---------------------------------------------------------------- graphics

#[tauri::command]
pub async fn graphics_read(state: State<'_, AppState>) -> Result<GraphicsState> {
    let mut warnings = Vec::new();
    let (found, view) = match graphics::global_settings_path() {
        Ok(path) => match std::fs::read_to_string(&path) {
            Ok(text) => match graphics::parse_global_settings(&text) {
                Ok(v) => (true, Some(v)),
                Err(e) => {
                    warnings.push(e.to_string());
                    (true, None)
                }
            },
            Err(e) => {
                warnings.push(format!("could not read the settings file: {e}"));
                (true, None)
            }
        },
        Err(e) => {
            warnings.push(e.to_string());
            (false, None)
        }
    };

    Ok(GraphicsState {
        global_settings_found: found,
        framerate_cap: view.as_ref().and_then(|v| v.framerate_cap),
        performance_stats_visible: view.as_ref().and_then(|v| v.performance_stats_visible),
        settings: graphics::build_settings(),
        allowlist_verified_on: allowlist::VERIFIED_ON.to_string(),
        warnings,
    })
}

#[tauri::command]
pub async fn graphics_apply(state: State<'_, AppState>, patch: SettingsPatch) -> Result<ApplyResult> {
    if patch.is_empty() {
        return Err(KStrapError::InvalidInput("no settings were supplied".into()));
    }

    let path = graphics::global_settings_path()?;
    let original = std::fs::read_to_string(&path)?;

    // Parse before snapshotting: if we cannot understand the file, we must not
    // create a snapshot that implies we were about to change it.
    graphics::parse_global_settings(&original)?;
    let updated = graphics::apply_patch(&original, &patch)?;

    let snap = crate::profiles::capture("graphics settings", std::slice::from_ref(&path))?;
    let snapshot_id = state.persist_snapshot(&snap)?;

    // Write via a temp file + rename so a crash mid-write cannot truncate the
    // user's real settings file.
    let tmp = path.with_extension("xml.kstrap-tmp");
    std::fs::write(&tmp, updated.as_bytes())?;
    if let Err(e) = std::fs::rename(&tmp, &path) {
        let _ = std::fs::remove_file(&tmp);
        return Err(e.into());
    }

    let mut applied = Vec::new();
    if patch.framerate_cap.is_some() {
        applied.push("framerate_cap".to_string());
    }
    if patch.performance_stats_visible.is_some() {
        applied.push("performance_stats_visible".to_string());
    }

    state.log_info("graphics", &format!("wrote {:?}", applied));
    Ok(ApplyResult {
        applied,
        skipped: vec![],
        snapshot_id,
        executed: true,
        note: "Written to GlobalBasicSettings_13.xml. Restart Roblox for the change to take effect."
            .to_string(),
    })
}

#[tauri::command]
pub async fn graphics_restore(state: State<'_, AppState>, snapshot_id: i64) -> Result<()> {
    let snap = state.load_snapshot(snapshot_id)?;
    crate::profiles::restore(&snap)?;
    state.log_info("graphics", &format!("restored snapshot {snapshot_id}"));
    Ok(())
}

// ---------------------------------------------------------------- network

#[tauri::command]
pub async fn network_diagnose(state: State<'_, AppState>) -> Result<NetworkReport> {
    state.log_info("network", "running diagnostics");
    let report = network::diagnose()?;
    state.log_info("network", &format!("{} layer result(s)", report.layers.len()));
    Ok(report)
}

// ---------------------------------------------------------------- mods

#[tauri::command]
pub async fn mods_list(state: State<'_, AppState>) -> Result<Vec<ModEntry>> {
    let conn = state.db.lock().map_err(|_| KStrapError::Internal("database lock poisoned".into()))?;
    let installed = database::installed_mod_slugs(&conn)?;
    Ok(mods::catalogue::list(&installed))
}

#[tauri::command]
pub async fn mods_install(state: State<'_, AppState>, slug: String) -> Result<ApplyResult> {
    let manifest = mods::catalogue::find(&slug)
        .ok_or_else(|| KStrapError::NotFound(format!("mod '{slug}' is not in the catalogue")))?;

    manifest.validate()?;
    state.log_info("mods", &format!("installing {slug}"));

    // Installation copies reviewed asset files only. The catalogue is empty in this
    // milestone, so there is nothing to copy; the validation above still runs, so the
    // policy is exercised by tests and cannot be bypassed by a future entry.
    Ok(ApplyResult::preference_only(
        vec![slug],
        vec![],
        "The mod catalogue ships empty in this build, so there were no files to copy.",
    ))
}

#[tauri::command]
pub async fn mods_uninstall(state: State<'_, AppState>, slug: String) -> Result<ApplyResult> {
    let conn = state.db.lock().map_err(|_| KStrapError::Internal("database lock poisoned".into()))?;
    let removed = conn.execute("DELETE FROM installed_mods WHERE slug = ?1", [&slug])?;
    if removed == 0 {
        return Err(KStrapError::NotFound(format!("mod '{slug}' is not installed")));
    }
    Ok(ApplyResult {
        applied: vec![slug],
        skipped: vec![],
        snapshot_id: None,
        executed: true,
        note: "Unregistered from the local database.".to_string(),
    })
}

// ---------------------------------------------------------------- profiles

#[tauri::command]
pub async fn profiles_list() -> Result<Vec<profiles::OptimizationProfile>> {
    Ok(profiles::list())
}

#[tauri::command]
pub async fn profiles_activate(
    state: State<'_, AppState>,
    kind: profiles::ProfileKind,
) -> Result<ApplyResult> {
    let profile = profiles::build(kind);
    let ids: Vec<String> = profile
        .actions
        .iter()
        .filter(|a| a.enabled && a.permitted)
        .map(|a| a.id.clone())
        .collect();
    state.log_info("profiles", &format!("selecting {} ({ids:?})", profile.name));
    Ok(ApplyResult::preference_only(
        ids,
        vec![],
        "Profile selected. KStrap has not changed anything on your system yet.",
    ))
}

// ---------------------------------------------------------------- diagnostics

#[derive(Serialize)]
pub struct DiagnosticsReport {
    pub app_version: String,
    pub build_hash: String,
    pub platform: String,
    pub records: Vec<crate::diagnostics::LogRecord>,
    pub snapshot_count: i64,
    pub db_path: String,
}

#[tauri::command]
pub async fn diagnostics_report(state: State<'_, AppState>) -> Result<DiagnosticsReport> {
    let conn = state.db.lock().map_err(|_| KStrapError::Internal("database lock poisoned".into()))?;
    Ok(DiagnosticsReport {
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        build_hash: option_env!("KSTRAP_BUILD_HASH").unwrap_or("development").to_string(),
        platform: std::env::consts::OS.to_string(),
        records: state.logs.snapshot(),
        snapshot_count: database::snapshot_count(&conn)?,
        db_path: database::db_path()?.display().to_string(),
    })
}

#[tauri::command]
pub async fn diagnostics_export(state: State<'_, AppState>) -> Result<String> {
    let dir = dirs::config_dir()
        .ok_or_else(|| KStrapError::NotFound("could not resolve %APPDATA%".into()))?
        .join("KStrap")
        .join("exports");
    std::fs::create_dir_all(&dir)?;
    let path = dir.join(format!(
        "kstrap-diagnostics-{}.json",
        chrono::Utc::now().format("%Y%m%dT%H%M%S")
    ));
    let body = serde_json::json!({
        "app_version": env!("CARGO_PKG_VERSION"),
        "platform": std::env::consts::OS,
        "records": state.logs.snapshot(),
        "note": "Locally generated. Contains file paths and version strings; no credentials or usernames."
    });
    std::fs::write(&path, serde_json::to_vec_pretty(&body).unwrap_or_default())?;
    Ok(path.display().to_string())
}

/// Snapshot listing, used by Diagnostics → Snapshots.
#[tauri::command]
pub async fn snapshots_list(state: State<'_, AppState>) -> Result<Vec<Snapshot>> {
    let conn = state.db.lock().map_err(|_| KStrapError::Internal("database lock poisoned".into()))?;
    let mut stmt = conn.prepare("SELECT id, created_at, label, manifest_json FROM snapshots ORDER BY id DESC")?;
    let rows = stmt.query_map([], |r| {
        let id: i64 = r.get(0)?;
        let manifest: String = r.get(3)?;
        // A corrupt manifest is surfaced as an empty snapshot with its label intact
        // rather than failing the whole list; the user can still see it exists.
        let mut snap: Snapshot = serde_json::from_str(&manifest).unwrap_or_else(|_| Snapshot {
            id: None,
            created_at: r.get::<_, String>(1).unwrap_or_default(),
            label: r.get::<_, String>(2).unwrap_or_default(),
            entries: vec![],
        });
        snap.id = Some(id);
        Ok(snap)
    })?;
    Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
}
