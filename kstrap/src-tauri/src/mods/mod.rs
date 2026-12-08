// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! Mod catalogue and installation.
//!
//! A mod is **data plus files**. It is never an executable and never a DLL, and no
//! manifest containing those can be installed — that is enforced by
//! `security::paths::resolve_within`, not by trusting the manifest.
//!
//! Mods are classified on two independent axes, which is the distinction the whole
//! safety story rests on:
//!
//! * `kind`   — what the mod *is* (cosmetic, UI theme, cursor pack…)
//! * `target` — where it *goes* (`desktop_only` or `client_assets`)
//!
//! Only `client_assets` touches the Roblox install, and even then only asset files
//! under the version directory, never code.

pub mod catalogue;

use crate::error::{KStrapError, Result};
use serde::{Deserialize, Serialize};
use std::path::Path;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ModKind {
    Cosmetic,
    UiTheme,
    CursorPack,
    Accessibility,
    Screenshot,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ModTarget {
    /// Lives entirely inside KStrap's data folder.
    DesktopOnly,
    /// Replaces asset files inside the Roblox version directory. Assets only.
    ClientAssets,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ModStatus {
    Available,
    Installed,
    Incompatible,
    Blocked,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModFile {
    /// Relative path. Validated by `resolve_within` before any use.
    pub path: String,
    pub sha256: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SecurityAssessment {
    pub summary: String,
    pub risks: Vec<String>,
    pub passes_policy: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModManifest {
    pub slug: String,
    pub name: String,
    pub description: String,
    pub author: String,
    pub version: String,
    pub license: String,
    pub source_url: String,
    pub kind: ModKind,
    pub target: ModTarget,
    pub sha256: String,
    pub compatibility: String,
    pub install_hint: String,
    pub removal_hint: String,
    pub assessment: SecurityAssessment,
    pub files: Vec<ModFile>,
}

impl ModManifest {
    /// Structural policy check. A manifest that cannot pass this is never installable,
    /// regardless of what the user clicks.
    pub fn validate(&self) -> Result<()> {
        if self.slug.trim().is_empty() {
            return Err(KStrapError::InvalidInput("mod has no slug".into()));
        }
        if self.files.is_empty() {
            return Err(KStrapError::InvalidInput(format!(
                "mod '{}' declares no files",
                self.slug
            )));
        }
        if !self.assessment.passes_policy {
            return Err(KStrapError::Unsupported(format!(
                "mod '{}' failed its own security assessment",
                self.slug
            )));
        }

        // Every declared path must be writable inside a sandbox root, and must not
        // carry an executable extension. We validate against a placeholder root: the
        // check is about the *shape* of the path, and the real root is applied later.
        let sandbox = Path::new(".");
        for f in &self.files {
            crate::security::paths::resolve_within(sandbox, &f.path).map_err(|e| {
                KStrapError::InvalidInput(format!(
                    "mod '{}' declares an unsafe path '{}': {e}",
                    self.slug, f.path
                ))
            })?;
            if f.sha256.len() != 64 || !f.sha256.chars().all(|c| c.is_ascii_hexdigit()) {
                return Err(KStrapError::Integrity(format!(
                    "mod '{}' file '{}' has a malformed SHA-256",
                    self.slug, f.path
                )));
            }
        }

        Ok(())
    }

    pub fn to_entry(&self, status: ModStatus) -> ModEntry {
        ModEntry {
            slug: self.slug.clone(),
            name: self.name.clone(),
            description: self.description.clone(),
            author: self.author.clone(),
            version: self.version.clone(),
            license: self.license.clone(),
            source_url: self.source_url.clone(),
            kind: self.kind,
            target: self.target,
            sha256: self.sha256.clone(),
            file_count: self.files.len(),
            compatibility: self.compatibility.clone(),
            install_hint: self.install_hint.clone(),
            removal_hint: self.removal_hint.clone(),
            assessment: self.assessment.clone(),
            status,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct ModEntry {
    pub slug: String,
    pub name: String,
    pub description: String,
    pub author: String,
    pub version: String,
    pub license: String,
    pub source_url: String,
    pub kind: ModKind,
    pub target: ModTarget,
    pub sha256: String,
    pub file_count: usize,
    pub compatibility: String,
    pub install_hint: String,
    pub removal_hint: String,
    pub assessment: SecurityAssessment,
    pub status: ModStatus,
}

#[cfg(test)]
mod tests {
    use super::*;

    fn manifest(files: Vec<(&str, &str)>) -> ModManifest {
        ModManifest {
            slug: "test-mod".into(),
            name: "Test".into(),
            description: "d".into(),
            author: "a".into(),
            version: "1.0.0".into(),
            license: "MIT".into(),
            source_url: "https://example.com".into(),
            kind: ModKind::Cosmetic,
            target: ModTarget::DesktopOnly,
            sha256: "0".repeat(64),
            compatibility: "All versions".into(),
            install_hint: "i".into(),
            removal_hint: "r".into(),
            assessment: SecurityAssessment {
                summary: "s".into(),
                risks: vec![],
                passes_policy: true,
            },
            files: files
                .into_iter()
                .map(|(p, h)| ModFile { path: p.into(), sha256: h.into() })
                .collect(),
        }
    }

    const HASH: &str = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

    #[test]
    fn a_well_formed_manifest_validates() {
        assert!(manifest(vec![("themes/ember.png", HASH)]).validate().is_ok());
    }

    #[test]
    fn a_dll_in_the_manifest_is_rejected() {
        let m = manifest(vec![("payload.dll", HASH)]);
        let err = m.validate().expect_err("must reject");
        assert!(matches!(err, KStrapError::InvalidInput(_)));
    }

    #[test]
    fn an_exe_in_the_manifest_is_rejected() {
        assert!(manifest(vec![("setup.exe", HASH)]).validate().is_err());
    }

    #[test]
    fn a_traversal_path_is_rejected() {
        assert!(manifest(vec![("../../Windows/System32/x.png", HASH)]).validate().is_err());
    }

    #[test]
    fn an_absolute_path_is_rejected() {
        assert!(manifest(vec![("C:/Windows/x.png", HASH)]).validate().is_err());
    }

    #[test]
    fn a_manifest_failing_its_own_assessment_is_rejected() {
        let mut m = manifest(vec![("ok.png", HASH)]);
        m.assessment.passes_policy = false;
        let err = m.validate().expect_err("must reject");
        assert!(matches!(err, KStrapError::Unsupported(_)));
    }

    #[test]
    fn an_empty_file_list_is_rejected() {
        assert!(manifest(vec![]).validate().is_err());
    }

    #[test]
    fn a_malformed_hash_is_rejected() {
        assert!(manifest(vec![("ok.png", "short")]).validate().is_err());
        assert!(manifest(vec![("ok.png", &"z".repeat(64))]).validate().is_err());
    }

    #[test]
    fn an_empty_slug_is_rejected() {
        let mut m = manifest(vec![("ok.png", HASH)]);
        m.slug = "  ".into();
        assert!(m.validate().is_err());
    }

    #[test]
    fn to_entry_preserves_the_file_count() {
        let m = manifest(vec![("a.png", HASH), ("b.png", HASH)]);
        assert_eq!(m.to_entry(ModStatus::Available).file_count, 2);
    }

    #[test]
    fn enums_serialise_to_snake_case() {
        assert_eq!(serde_json::to_string(&ModTarget::ClientAssets).unwrap(), "\"client_assets\"");
        assert_eq!(serde_json::to_string(&ModKind::CursorPack).unwrap(), "\"cursor_pack\"");
    }
}
