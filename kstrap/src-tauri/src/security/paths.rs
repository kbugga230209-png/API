// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! Filesystem containment.
//!
//! Every write KStrap makes outside its own data directory goes through
//! [`resolve_within`]. The threat being defended against is a malicious mod
//! manifest or a compromised catalogue naming a path like
//! `..\..\Windows\System32\evil.dll`.
//!
//! Defence is layered and deliberately redundant:
//!   1. reject absolute and drive-relative inputs outright
//!   2. reject any component that is `..` (after normalisation)
//!   3. reject components that are Windows reserved device names
//!   4. reject executable/script extensions for mod-sourced writes
//!   5. canonicalise the target's parent and require the root to be a prefix
//!   6. reject symlinks/reparse points encountered along the way

use crate::error::{KStrapError, Result};
use std::path::{Component, Path, PathBuf};

/// Extensions that may never be written from mod content, under any circumstance.
///
/// This is policy S5 from SECURITY.md: mods are data plus assets, never code.
const FORBIDDEN_EXTENSIONS: &[&str] = &[
    "exe", "dll", "sys", "scr", "com", "cpl", "ocx", "drv", "msi", "msp", "bat", "cmd", "ps1",
    "psm1", "vbs", "vbe", "js", "jse", "wsf", "wsh", "hta", "lnk", "reg", "jar", "msix", "appx",
];

/// Windows reserved device names. These resolve to devices regardless of directory.
const RESERVED_NAMES: &[&str] = &[
    "con", "prn", "aux", "nul", "com1", "com2", "com3", "com4", "com5", "com6", "com7", "com8",
    "com9", "lpt1", "lpt2", "lpt3", "lpt4", "lpt5", "lpt6", "lpt7", "lpt8", "lpt9",
];

fn is_reserved(component: &str) -> bool {
    // Reserved names are matched on the stem, so "con.txt" is also reserved.
    let stem = component
        .split('.')
        .next()
        .unwrap_or(component)
        .trim_end_matches(' ')
        .to_ascii_lowercase();
    RESERVED_NAMES.contains(&stem.as_str())
}

pub fn has_forbidden_extension(path: &Path) -> bool {
    match path.extension().and_then(|e| e.to_str()) {
        Some(ext) => FORBIDDEN_EXTENSIONS.contains(&ext.to_ascii_lowercase().as_str()),
        None => false,
    }
}

/// Resolve `relative` inside `root`, or fail.
///
/// The returned path is not created; it is only proven safe to create.
pub fn resolve_within(root: &Path, relative: &str) -> Result<PathBuf> {
    if relative.trim().is_empty() {
        return Err(KStrapError::InvalidInput("path is empty".into()));
    }

    let rel = Path::new(relative);

    // (1) absolute or drive-relative paths are never acceptable from content.
    if rel.is_absolute() {
        return Err(KStrapError::InvalidInput(format!(
            "absolute path rejected: {relative}"
        )));
    }
    for comp in rel.components() {
        match comp {
            Component::ParentDir => {
                return Err(KStrapError::InvalidInput(format!(
                    "path traversal rejected: {relative}"
                )))
            }
            Component::RootDir | Component::Prefix(_) => {
                return Err(KStrapError::InvalidInput(format!(
                    "rooted path rejected: {relative}"
                )))
            }
            Component::Normal(name) => {
                let s = name.to_string_lossy();
                // (3) reserved device names, and NUL/control characters.
                if is_reserved(&s) {
                    return Err(KStrapError::InvalidInput(format!(
                        "reserved device name rejected: {s}"
                    )));
                }
                if s.chars().any(|c| c == '\0' || c.is_control()) {
                    return Err(KStrapError::InvalidInput(
                        "path contains control characters".into(),
                    ));
                }
            }
            Component::CurDir => {}
        }
    }

    // (4) no executable content, ever.
    if has_forbidden_extension(rel) {
        return Err(KStrapError::InvalidInput(format!(
            "refusing to write an executable or script file: {relative}"
        )));
    }

    let candidate = root.join(rel);

    // (5) canonicalise the deepest existing ancestor and prove containment.
    let canonical_root = canonical_root(root)?;
    let canonical_parent = canonical_parent_of(&candidate)?;

    if !canonical_parent.starts_with(&canonical_root) {
        return Err(KStrapError::InvalidInput(format!(
            "resolved path escapes the allowed root: {relative}"
        )));
    }

    // (6) the canonicalised parent resolving outside the root is exactly how a
    // symlinked or junctioned directory would escape; step 5 already catches it,
    // but we also refuse a final component that is itself an existing symlink.
    if let Ok(meta) = std::fs::symlink_metadata(&candidate) {
        if meta.file_type().is_symlink() {
            return Err(KStrapError::InvalidInput(format!(
                "target is a symlink or reparse point: {relative}"
            )));
        }
    }

    Ok(candidate)
}

fn canonical_root(root: &Path) -> Result<PathBuf> {
    match root.canonicalize() {
        Ok(p) => Ok(p),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
            // The root not existing yet is fine during first-run bootstrap; fall back
            // to the absolute form so prefix checks still work.
            std::path::absolute(root).map_err(|_| KStrapError::Io(format!("bad root: {}", root.display())))
        }
        Err(e) => Err(e.into()),
    }
}

/// Canonicalise the deepest ancestor of `path` that exists, then re-append the
/// remaining components as *owned* path segments.
///
/// This lets us check containment for a file that does not exist yet without
/// creating anything, while still catching a symlinked ancestor.
fn canonical_parent_of(path: &Path) -> Result<PathBuf> {
    let parent = path
        .parent()
        .ok_or_else(|| KStrapError::InvalidInput("path has no parent directory".into()))?;

    if parent.exists() {
        return Ok(parent.canonicalize()?);
    }

    // Collect owned components walking up until we hit something that exists.
    let mut existing: PathBuf = parent.to_path_buf();
    let mut tail: Vec<std::ffi::OsString> = Vec::new();

    while !existing.exists() {
        let Some(name) = existing.file_name().map(|n| n.to_os_string()) else {
            return Err(KStrapError::InvalidInput(
                "could not resolve any existing ancestor for the path".into(),
            ));
        };
        tail.push(name);
        match existing.parent() {
            Some(p) => existing = p.to_path_buf(),
            None => {
                return Err(KStrapError::InvalidInput(
                    "could not resolve any existing ancestor for the path".into(),
                ))
            }
        }
    }

    let mut out = existing.canonicalize()?;
    for part in tail.iter().rev() {
        out.push(part);
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn root() -> (tempfile::TempDir, PathBuf) {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path().join("root");
        std::fs::create_dir_all(&root).expect("mkdir");
        (dir, root)
    }

    #[test]
    fn accepts_a_plain_relative_path() {
        let (_d, root) = root();
        let p = resolve_within(&root, "content/textures/a.png").expect("ok");
        assert!(p.starts_with(&root));
    }

    #[test]
    fn accepts_a_single_segment() {
        let (_d, root) = root();
        assert!(resolve_within(&root, "settings.json").is_ok());
    }

    #[test]
    fn rejects_parent_traversal() {
        let (_d, root) = root();
        for bad in [
            "../evil",
            "a/../../evil",
            "a/b/../../../evil",
            "..\\evil",
            "a\\..\\..\\evil",
        ] {
            let err = resolve_within(&root, bad).expect_err(bad);
            assert!(matches!(err, KStrapError::InvalidInput(_)), "{bad} should be rejected");
        }
    }

    #[test]
    fn rejects_absolute_paths() {
        let (_d, root) = root();
        assert!(resolve_within(&root, "/etc/passwd").is_err());
        assert!(resolve_within(&root, "C:\\Windows\\System32\\evil.dll").is_err());
    }

    #[test]
    fn rejects_executable_and_script_extensions() {
        let (_d, root) = root();
        for bad in [
            "mod.dll",
            "mod.DLL",
            "loader.exe",
            "run.bat",
            "run.ps1",
            "hook.vbs",
            "driver.sys",
            "shortcut.lnk",
        ] {
            let err = resolve_within(&root, bad).expect_err(bad);
            assert!(matches!(err, KStrapError::InvalidInput(_)), "{bad}");
        }
    }

    #[test]
    fn allows_ordinary_asset_extensions() {
        let (_d, root) = root();
        for good in ["a.png", "b.dds", "c.ogg", "d.json", "e.xml", "f.txt", "g.ttf"] {
            assert!(resolve_within(&root, good).is_ok(), "{good}");
        }
    }

    #[test]
    fn rejects_reserved_device_names() {
        let (_d, root) = root();
        for bad in ["con", "CON", "nul.txt", "com1.dat", "lpt9"] {
            assert!(resolve_within(&root, bad).is_err(), "{bad} should be rejected");
        }
    }

    #[test]
    fn rejects_empty_and_control_characters() {
        let (_d, root) = root();
        assert!(resolve_within(&root, "").is_err());
        assert!(resolve_within(&root, "   ").is_err());
        assert!(resolve_within(&root, "bad\u{0}name.png").is_err());
    }

    #[test]
    fn normalises_cur_dir_components() {
        let (_d, root) = root();
        let p = resolve_within(&root, "./a/./b.png").expect("ok");
        assert!(p.starts_with(&root));
    }

    #[test]
    fn existing_file_inside_root_resolves() {
        let (_d, root) = root();
        std::fs::write(root.join("real.png"), b"x").expect("write");
        assert!(resolve_within(&root, "real.png").is_ok());
    }

    #[test]
    fn has_forbidden_extension_is_case_insensitive() {
        assert!(has_forbidden_extension(Path::new("x.DlL")));
        assert!(!has_forbidden_extension(Path::new("x.png")));
        assert!(!has_forbidden_extension(Path::new("noext")));
    }
}
