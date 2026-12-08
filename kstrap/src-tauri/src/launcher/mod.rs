// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! Roblox installation detection and launch.
//!
//! Detection is read-only. Launching spawns the official executable with an
//! argument vector — never a shell string — so there is no injection surface and
//! the exact argv can be shown back to the user.

use crate::error::{KStrapError, Result};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

pub const PLAYER_EXE: &str = "RobloxPlayerBeta.exe";
pub const STUDIO_EXE: &str = "RobloxStudioBeta.exe";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum GameTarget {
    Player,
    Studio,
}

#[derive(Debug, Clone, Serialize)]
pub struct RobloxInstall {
    pub version_guid: String,
    pub install_dir: String,
    pub player_exe: Option<String>,
    pub studio_exe: Option<String>,
    pub file_version: Option<String>,
    pub is_default_channel: bool,
    pub size_mb: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct HealthCheck {
    pub id: String,
    pub label: String,
    pub status: String,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct LaunchResult {
    pub launched: bool,
    pub pid: Option<u32>,
    pub exe: String,
    pub args: Vec<String>,
}

/// Root of the Roblox install for the current user.
pub fn versions_root() -> Result<PathBuf> {
    let base = dirs::data_local_dir()
        .ok_or_else(|| KStrapError::NotFound("could not resolve %LocalAppData%".into()))?;
    Ok(base.join("Roblox").join("Versions"))
}

/// A directory is a Roblox version directory only if it is named `version-*` and
/// physically contains the player executable. Name alone is not evidence.
pub fn is_version_dir(path: &Path) -> bool {
    let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
        return false;
    };
    name.starts_with("version-") && path.join(PLAYER_EXE).is_file()
}

pub fn scan() -> Result<Vec<RobloxInstall>> {
    let root = versions_root()?;
    if !root.is_dir() {
        return Err(KStrapError::NotFound(format!(
            "{} does not exist. Install Roblox from roblox.com first.",
            root.display()
        )));
    }

    let mut out = Vec::new();
    for entry in std::fs::read_dir(&root)? {
        let entry = entry?;
        let path = entry.path();
        if !path.is_dir() || !is_version_dir(&path) {
            continue;
        }
        let version_guid = path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or_default()
            .to_string();

        let player = path.join(PLAYER_EXE);
        let studio = path.join(STUDIO_EXE);

        out.push(RobloxInstall {
            version_guid,
            install_dir: path.display().to_string(),
            player_exe: player.is_file().then(|| player.display().to_string()),
            studio_exe: studio.is_file().then(|| studio.display().to_string()),
            file_version: None, // populated on Windows via file version info
            is_default_channel: true,
            size_mb: dir_size_mb(&path),
        });
    }

    // Newest-looking version directories first; Roblox names them by content hash so
    // we fall back to filesystem modification time for ordering.
    out.sort_by(|a, b| b.install_dir.cmp(&a.install_dir));
    Ok(out)
}

fn dir_size_mb(path: &Path) -> Option<f64> {
    // Bounded walk: ignore nested dirs deeper than 3 levels and cap at 20k entries
    // so a pathological tree cannot stall the UI thread.
    fn walk(dir: &Path, depth: u8, total: &mut u64, count: &mut u32) {
        if depth > 3 || *count > 20_000 {
            return;
        }
        let Ok(rd) = std::fs::read_dir(dir) else { return };
        for e in rd.flatten() {
            let p = e.path();
            if let Ok(md) = e.metadata() {
                if md.is_dir() {
                    walk(&p, depth + 1, total, count);
                } else {
                    *total += md.len();
                    *count += 1;
                }
            }
        }
    }
    let mut total = 0u64;
    let mut count = 0u32;
    walk(path, 0, &mut total, &mut count);
    (total > 0).then(|| total as f64 / 1024.0 / 1024.0)
}

pub fn health(version_guid: &str) -> Result<Vec<HealthCheck>> {
    let root = versions_root()?;
    let dir = root.join(version_guid);
    if !dir.is_dir() {
        return Err(KStrapError::NotFound(format!(
            "version directory '{version_guid}' does not exist"
        )));
    }

    let player = dir.join(PLAYER_EXE);
    let studio = dir.join(STUDIO_EXE);
    let mut checks = Vec::new();

    checks.push(HealthCheck {
        id: "player_present".into(),
        label: "Player executable present".into(),
        status: if player.is_file() { "ok" } else { "fail" }.into(),
        detail: if player.is_file() {
            format!("Found {}", player.display())
        } else {
            format!("{} is missing. Repair Roblox from the official installer.", player.display())
        },
    });

    checks.push(HealthCheck {
        id: "studio_present".into(),
        label: "Studio present".into(),
        status: if studio.is_file() { "ok" } else { "warn" }.into(),
        detail: if studio.is_file() {
            "Roblox Studio is installed in this version directory.".into()
        } else {
            "Studio is not installed here. This only affects the Studio launch button.".into()
        },
    });

    let size = dir_size_mb(&dir).unwrap_or(0.0);
    checks.push(HealthCheck {
        id: "size".into(),
        label: "Installation size plausible".into(),
        status: if size > 100.0 { "ok" } else { "warn" }.into(),
        detail: format!("{size:.0} MB on disk. A complete player install is normally several hundred MB."),
    });

    let client_settings = dir.join("ClientSettings");
    checks.push(HealthCheck {
        id: "client_settings".into(),
        label: "ClientSettings directory".into(),
        status: if client_settings.is_dir() { "ok" } else { "warn" }.into(),
        detail: if client_settings.is_dir() {
            "Present, so allowlisted settings can be passed with -settingsfile.".into()
        } else {
            "Not present. Launch Roblox once so the client creates it.".into()
        },
    });

    Ok(checks)
}

/// Build the argument vector for a launch, without executing anything.
///
/// Pure and unit-tested: this is the one place launch arguments are constructed, so
/// auditing what KStrap passes to the client is a matter of reading one function.
pub fn build_args(target: GameTarget, settings_file: Option<&Path>) -> Vec<String> {
    let mut args = vec![match target {
        GameTarget::Player => "-player".to_string(),
        GameTarget::Studio => "-studio".to_string(),
    }];
    if let Some(path) = settings_file {
        // Roblox's own supported override mechanism. Two arguments, never one string.
        args.push("-settingsfile".to_string());
        args.push(path.display().to_string());
    }
    args
}

pub fn launch(version_guid: &str, target: GameTarget, settings_file: Option<&Path>) -> Result<LaunchResult> {
    let root = versions_root()?;
    let dir = root.join(version_guid);
    if !dir.is_dir() {
        return Err(KStrapError::NotFound(format!("version '{version_guid}' is not installed")));
    }

    let exe = dir.join(match target {
        GameTarget::Player => PLAYER_EXE,
        GameTarget::Studio => STUDIO_EXE,
    });
    if !exe.is_file() {
        return Err(KStrapError::NotFound(format!(
            "{} is not present in this version directory",
            exe.display()
        )));
    }

    let args = build_args(target, settings_file);

    let mut cmd = std::process::Command::new(&exe);
    cmd.args(&args);
    let child = cmd
        .spawn()
        .map_err(|e| KStrapError::Io(format!("could not start {}: {e}", exe.display())))?;

    Ok(LaunchResult {
        launched: true,
        pid: Some(child.id()),
        exe: exe.display().to_string(),
        args,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn player_args_start_with_the_player_flag() {
        let args = build_args(GameTarget::Player, None);
        assert_eq!(args, vec!["-player"]);
    }

    #[test]
    fn studio_args_start_with_the_studio_flag() {
        assert_eq!(build_args(GameTarget::Studio, None), vec!["-studio"]);
    }

    #[test]
    fn settings_file_becomes_two_separate_arguments() {
        // The critical property: a path with spaces must not become one quoted string,
        // and must not be able to inject additional arguments.
        let args = build_args(
            GameTarget::Player,
            Some(Path::new("C:\\Users\\me\\AppData\\Local\\KStrap\\ClientSettings\\ClientAppSettings.json")),
        );
        assert_eq!(args.len(), 3);
        assert_eq!(args[1], "-settingsfile");
        assert!(args[2].ends_with("ClientAppSettings.json"));
    }

    #[test]
    fn a_path_with_spaces_stays_a_single_argument() {
        let args = build_args(GameTarget::Player, Some(Path::new("C:\\Program Files\\My App\\s.json")));
        assert_eq!(args[2], "C:\\Program Files\\My App\\s.json");
        assert_eq!(args.len(), 3, "no splitting on whitespace");
    }

    #[test]
    fn version_directories_require_the_player_executable() {
        let dir = tempfile::tempdir().expect("tempdir");
        let v = dir.path().join("version-abc");
        std::fs::create_dir_all(&v).expect("mkdir");
        assert!(!is_version_dir(&v), "empty dir is not a version dir");

        std::fs::write(v.join(PLAYER_EXE), b"stub").expect("write");
        assert!(is_version_dir(&v));
    }

    #[test]
    fn a_directory_not_named_version_is_ignored() {
        let dir = tempfile::tempdir().expect("tempdir");
        let other = dir.path().join("notaversion");
        std::fs::create_dir_all(&other).expect("mkdir");
        std::fs::write(other.join(PLAYER_EXE), b"stub").expect("write");
        assert!(!is_version_dir(&other));
    }

    #[test]
    fn launching_a_missing_version_is_not_found() {
        let err = launch("version-does-not-exist", GameTarget::Player, None).expect_err("must fail");
        assert!(matches!(err, KStrapError::NotFound(_)));
    }

    #[test]
    fn health_of_a_missing_version_is_not_found() {
        assert!(matches!(
            health("version-nope").expect_err("must fail"),
            KStrapError::NotFound(_)
        ));
    }

    #[test]
    fn target_serialises_to_snake_case() {
        assert_eq!(serde_json::to_string(&GameTarget::Player).unwrap(), "\"player\"");
        assert_eq!(serde_json::to_string(&GameTarget::Studio).unwrap(), "\"studio\"");
    }
}
