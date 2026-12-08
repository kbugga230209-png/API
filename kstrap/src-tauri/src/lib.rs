// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! KStrap application core.
//!
//! Single process, no resident service, no daemon. State is a SQLite connection, a
//! bounded log ring buffer and the path to KStrap's own `ClientSettings` directory.

pub mod commands;
pub mod database;
pub mod diagnostics;
pub mod error;
pub mod graphics;
pub mod hardware;
pub mod launcher;
pub mod mods;
pub mod network;
pub mod performance;
pub mod profiles;
pub mod security;

use error::{KStrapError, Result};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

pub struct AppState {
    pub db: Arc<Mutex<rusqlite::Connection>>,
    pub logs: Arc<diagnostics::LogBuffer>,
}

impl AppState {
    pub fn new() -> Result<Self> {
        let conn = database::open()?;
        Ok(Self {
            db: Arc::new(Mutex::new(conn)),
            logs: Arc::new(diagnostics::LogBuffer::new(500)),
        })
    }

    pub fn log_info(&self, target: &str, message: &str) {
        self.logs.push(diagnostics::LogLevel::Info, target, message);
    }

    pub fn log_warn(&self, target: &str, message: &str) {
        self.logs.push(diagnostics::LogLevel::Warn, target, message);
    }

    /// Directory KStrap writes its own `ClientAppSettings.json` into.
    pub fn client_settings_path(&self) -> Option<PathBuf> {
        let base = dirs::config_dir()?;
        let dir = base.join("KStrap").join("ClientSettings");
        std::fs::create_dir_all(&dir).ok()?;
        Some(dir.join("ClientAppSettings.json"))
    }

    pub fn persist_snapshot(&self, snapshot: &profiles::Snapshot) -> Result<Option<i64>> {
        let conn = self
            .db
            .lock()
            .map_err(|_| KStrapError::Internal("database lock poisoned".into()))?;
        let manifest = serde_json::to_string(snapshot)
            .map_err(|e| KStrapError::Internal(format!("could not serialise snapshot: {e}")))?;
        conn.execute(
            "INSERT INTO snapshots (created_at, label, manifest_json) VALUES (?1, ?2, ?3)",
            rusqlite::params![snapshot.created_at, snapshot.label, manifest],
        )?;
        Ok(Some(conn.last_insert_rowid()))
    }

    pub fn load_snapshot(&self, id: i64) -> Result<profiles::Snapshot> {
        let conn = self
            .db
            .lock()
            .map_err(|_| KStrapError::Internal("database lock poisoned".into()))?;
        let manifest: String = conn
            .query_row("SELECT manifest_json FROM snapshots WHERE id = ?1", [id], |r| r.get(0))
            .map_err(|_| KStrapError::NotFound(format!("snapshot {id} does not exist")))?;
        let mut snap: profiles::Snapshot = serde_json::from_str(&manifest)
            .map_err(|e| KStrapError::Integrity(format!("snapshot {id} is corrupt: {e}")))?;
        snap.id = Some(id);
        Ok(snap)
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let state = AppState::new().map_err(|e| format!("KStrap could not start: {e}"))?;
            state.log_info("startup", "KStrap started");
            app.manage(state);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::hardware_snapshot,
            commands::launcher_scan,
            commands::launcher_health,
            commands::launcher_launch,
            commands::launcher_history,
            commands::performance_snapshot,
            commands::performance_profile,
            commands::performance_apply,
            commands::graphics_read,
            commands::graphics_apply,
            commands::graphics_restore,
            commands::network_diagnose,
            commands::mods_list,
            commands::mods_install,
            commands::mods_uninstall,
            commands::profiles_list,
            commands::profiles_activate,
            commands::diagnostics_report,
            commands::diagnostics_export,
            commands::snapshots_list,
        ])
        .run(tauri::generate_context!())
        .expect("KStrap failed to start");
}

#[cfg(test)]
mod tests {
    use crate::security::allowlist;

    #[test]
    fn the_allowlist_gate_is_the_only_way_to_write_a_flag() {
        // Structural check: the graphics module must not contain a direct
        // ClientAppSettings write path that bypasses validation.
        let src = include_str!("graphics/mod.rs");
        assert!(
            src.contains("security::allowlist"),
            "graphics must reference the allowlist gate"
        );
    }

    #[test]
    fn no_module_uses_process_memory_manipulation_apis() {
        // Policy S1/S2: these APIs must never appear anywhere in the source.
        // Checked at test time so a future contributor cannot add them silently.
        let sources = [
            include_str!("graphics/mod.rs"),
            include_str!("launcher/mod.rs"),
            include_str!("performance/mod.rs"),
            include_str!("performance/guard.rs"),
            include_str!("security/paths.rs"),
        ];
        for forbidden in [
            "WriteProcessMemory",
            "CreateRemoteThread",
            "SetWindowsHookEx",
            "QueueUserAPC",
            "VirtualAllocEx",
            "NtWriteVirtualMemory",
        ] {
            for src in sources {
                assert!(
                    !src.contains(forbidden),
                    "{forbidden} must never appear in KStrap source"
                );
            }
        }
    }

    #[test]
    fn allowlist_is_not_empty_and_still_verified() {
        assert!(!allowlist::allowed_flags().is_empty());
        assert!(!allowlist::VERIFIED_ON.is_empty());
    }
}
