// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! Snapshots: the reversibility contract.
//!
//! Before any change to a file outside KStrap's own folder, the original bytes are
//! copied into a content-addressed backup directory and recorded in the database.
//! Restoring writes those exact bytes back — it never regenerates a file from a
//! description, because a regeneration is not a restoration.

use crate::error::{KStrapError, Result};
use crate::security::hash;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SnapshotEntry {
    /// Absolute path of the file as it was when captured.
    pub target: String,
    /// Path of the copy inside the backup directory.
    pub backup: String,
    pub sha256: String,
    /// False when the file did not exist before (a restore therefore deletes it).
    pub existed_before: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Snapshot {
    pub id: Option<i64>,
    pub created_at: String,
    pub label: String,
    pub entries: Vec<SnapshotEntry>,
}

/// Root of the snapshot store: `%APPDATA%\KStrap\backups`.
pub fn backups_root() -> Result<PathBuf> {
    let base = dirs::config_dir()
        .ok_or_else(|| KStrapError::NotFound("could not resolve %APPDATA%".into()))?;
    Ok(base.join("KStrap").join("backups"))
}

/// Copy `paths` into a new snapshot directory, returning the manifest.
///
/// Files that do not exist are recorded with `existed_before = false` so that a
/// restore removes the file rather than leaving a stray copy behind.
pub fn capture(label: &str, paths: &[PathBuf]) -> Result<Snapshot> {
    let stamp = chrono::Utc::now().format("%Y%m%dT%H%M%S%3f").to_string();
    let dir = backups_root()?.join(&stamp);
    std::fs::create_dir_all(&dir)?;

    let mut entries = Vec::new();
    for (i, target) in paths.iter().enumerate() {
        if !target.is_file() {
            entries.push(SnapshotEntry {
                target: target.display().to_string(),
                backup: String::new(),
                sha256: String::new(),
                existed_before: false,
            });
            continue;
        }

        let digest = hash::hash_file(target)?;
        // Name the copy by index + digest so two files with the same name cannot clash.
        let name = format!("{i}-{}", &digest[..16]);
        let backup = dir.join(&name);
        std::fs::copy(target, &backup)?;

        // Prove the copy is faithful before declaring the snapshot valid.
        let copied = hash::hash_file(&backup)?;
        if !hash::digest_eq(&copied, &digest) {
            return Err(KStrapError::Integrity(format!(
                "snapshot copy of {} does not match its source",
                target.display()
            )));
        }

        entries.push(SnapshotEntry {
            target: target.display().to_string(),
            backup: backup.display().to_string(),
            sha256: digest,
            existed_before: true,
        });
    }

    Ok(Snapshot {
        id: None,
        created_at: chrono::Utc::now().to_rfc3339(),
        label: label.to_string(),
        entries,
    })
}

/// Restore every entry in `snapshot`.
///
/// Refuses to restore a file whose backup no longer matches its recorded hash: a
/// corrupted backup must not silently become the user's live configuration.
pub fn restore(snapshot: &Snapshot) -> Result<usize> {
    let mut restored = 0usize;
    for e in &snapshot.entries {
        let target = Path::new(&e.target);
        if !e.existed_before {
            // The file did not exist before the change; remove it if present.
            if target.is_file() {
                std::fs::remove_file(target)?;
            }
            restored += 1;
            continue;
        }

        let backup = Path::new(&e.backup);
        if !backup.is_file() {
            return Err(KStrapError::Integrity(format!(
                "backup for {} is missing; refusing to restore a partial snapshot",
                e.target
            )));
        }
        hash::verify_file(backup, &e.sha256)?;

        if let Some(parent) = target.parent() {
            std::fs::create_dir_all(parent)?;
        }
        std::fs::copy(backup, target)?;
        restored += 1;
    }
    Ok(restored)
}

/// Prune old snapshot directories, keeping the newest `keep`.
pub fn prune(keep: usize) -> Result<usize> {
    let root = backups_root()?;
    if !root.is_dir() {
        return Ok(0);
    }
    let mut dirs: Vec<PathBuf> = std::fs::read_dir(&root)?
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.is_dir())
        .collect();
    // Directory names are timestamp-sorted, so lexical ordering is chronological.
    dirs.sort();
    let mut removed = 0usize;
    if dirs.len() > keep {
        for d in &dirs[..dirs.len() - keep] {
            std::fs::remove_dir_all(d)?;
            removed += 1;
        }
    }
    Ok(removed)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn capture_records_existing_files_with_their_hash() {
        let dir = tempfile::tempdir().expect("tempdir");
        let f = dir.path().join("ClientAppSettings.json");
        std::fs::write(&f, br#"{"A":"1"}"#).expect("write");

        let snap = capture("test", &[f.clone()]).expect("capture");
        assert_eq!(snap.entries.len(), 1);
        assert!(snap.entries[0].existed_before);
        assert_eq!(snap.entries[0].sha256, hash::hash_bytes(br#"{"A":"1"}"#));
        assert!(Path::new(&snap.entries[0].backup).is_file());
    }

    #[test]
    fn capture_records_missing_files_as_not_previously_existing() {
        let dir = tempfile::tempdir().expect("tempdir");
        let missing = dir.path().join("nope.json");
        let snap = capture("test", &[missing]).expect("capture");
        assert!(!snap.entries[0].existed_before);
        assert!(snap.entries[0].backup.is_empty());
    }

    #[test]
    fn restore_returns_a_file_to_its_exact_original_bytes() {
        let dir = tempfile::tempdir().expect("tempdir");
        let f = dir.path().join("settings.xml");
        let original = b"<roblox><Item class=\"UserGameSettings\"/></roblox>";
        std::fs::write(&f, original).expect("write");

        let snap = capture("test", &[f.clone()]).expect("capture");
        std::fs::write(&f, b"<robLox>MODIFIED</robLox>").expect("modify");
        assert_ne!(std::fs::read(&f).unwrap(), original);

        restore(&snap).expect("restore");
        assert_eq!(std::fs::read(&f).unwrap(), original, "byte-for-byte restoration");
    }

    #[test]
    fn restore_deletes_a_file_that_did_not_exist_before() {
        let dir = tempfile::tempdir().expect("tempdir");
        let f = dir.path().join("created-by-us.json");
        let snap = capture("test", &[f.clone()]).expect("capture");
        std::fs::write(&f, b"new").expect("create");
        assert!(f.is_file());

        restore(&snap).expect("restore");
        assert!(!f.exists(), "a file that did not exist before the change is removed");
    }

    #[test]
    fn restore_refuses_a_tampered_backup() {
        let dir = tempfile::tempdir().expect("tempdir");
        let f = dir.path().join("x.txt");
        std::fs::write(&f, b"original").expect("write");
        let snap = capture("test", &[f]).expect("capture");

        // Corrupt the backup on disk.
        std::fs::write(&snap.entries[0].backup, b"tampered").expect("write");
        let err = restore(&snap).expect_err("must refuse");
        assert!(matches!(err, KStrapError::Integrity(_)));
    }

    #[test]
    fn restore_refuses_when_a_backup_is_missing() {
        let dir = tempfile::tempdir().expect("tempdir");
        let f = dir.path().join("y.txt");
        std::fs::write(&f, b"data").expect("write");
        let snap = capture("test", &[f]).expect("capture");
        std::fs::remove_file(&snap.entries[0].backup).expect("remove");

        assert!(matches!(restore(&snap).expect_err("must refuse"), KStrapError::Integrity(_)));
    }

    #[test]
    fn two_files_with_the_same_basename_do_not_collide() {
        let a = tempfile::tempdir().expect("a");
        let b = tempfile::tempdir().expect("b");
        let f1 = a.path().join("same.json");
        let f2 = b.path().join("same.json");
        std::fs::write(&f1, b"one").expect("write");
        std::fs::write(&f2, b"two").expect("write");

        let snap = capture("test", &[f1, f2]).expect("capture");
        assert_ne!(snap.entries[0].backup, snap.entries[1].backup);
        assert_eq!(std::fs::read(&snap.entries[0].backup).unwrap(), b"one");
        assert_eq!(std::fs::read(&snap.entries[1].backup).unwrap(), b"two");
    }
}
