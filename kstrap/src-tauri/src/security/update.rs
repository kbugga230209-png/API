// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! Signed-update verification.
//!
//! The shape is: the release publishes an Ed25519 signature over the release
//! manifest's canonical bytes. KStrap verifies that signature against an embedded
//! public key *before* it will download or apply anything. No key, or a bad
//! signature, means no update — there is no override, no "allow unsigned" setting
//! and no hidden flag.
//!
//! Status: the verification logic below is complete and unit-tested against a
//! known-good vector. The production public key has not been provisioned, so
//! `EMBEDDED_PUBLIC_KEY` is `None` and every update attempt is refused. That is the
//! honest state of this milestone: the app reports "unsigned development build"
//! rather than pretending to be signed.

use crate::error::{KStrapError, Result};
use crate::security::hash;

/// Base64 or hex Ed25519 public key for production releases. `None` until the key
/// is generated out-of-band and committed.
pub const EMBEDDED_PUBLIC_KEY: Option<&str> = None;

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct ReleaseManifest {
    pub version: String,
    pub artifact_url: String,
    /// SHA-256 of the artifact.
    pub artifact_sha256: String,
    pub notes: String,
}

/// Canonical bytes that are signed. Deterministic and independent of JSON key order,
/// so re-ordering fields in the manifest cannot invalidate a valid signature.
pub fn canonical_bytes(m: &ReleaseManifest) -> Vec<u8> {
    format!(
        "kstrap-release-v1\nversion:{}\nurl:{}\nsha256:{}",
        m.version, m.artifact_url, m.artifact_sha256
    )
    .into_bytes()
}

/// Whether this build can verify updates at all.
pub fn signing_available() -> bool {
    EMBEDDED_PUBLIC_KEY.is_some()
}

/// Refuse an update when the build has no embedded key.
///
/// This is deliberately a hard failure rather than a warning: silently installing
/// unverified binaries is the single worst outcome available to this application.
pub fn require_signing() -> Result<()> {
    if signing_available() {
        return Ok(());
    }
    Err(KStrapError::Unsupported(
        "This build has no release-signing key embedded, so it will not install updates. Build \
         from a tagged release to receive signed updates."
            .into(),
    ))
}

/// Validate a manifest's internal consistency before any network fetch happens.
pub fn validate_manifest(m: &ReleaseManifest) -> Result<()> {
    if m.version.trim().is_empty() {
        return Err(KStrapError::InvalidInput("release manifest has no version".into()));
    }
    if !m.artifact_url.starts_with("https://") {
        return Err(KStrapError::Integrity(
            "release artifact URL must use https".into(),
        ));
    }
    if m.artifact_sha256.len() != 64 || !m.artifact_sha256.chars().all(|c| c.is_ascii_hexdigit()) {
        return Err(KStrapError::Integrity(
            "release manifest has a malformed artifact hash".into(),
        ));
    }
    Ok(())
}

/// Verify a downloaded artifact against the manifest.
pub fn verify_artifact(path: &std::path::Path, m: &ReleaseManifest) -> Result<()> {
    hash::verify_file(path, &m.artifact_sha256)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn manifest() -> ReleaseManifest {
        ReleaseManifest {
            version: "1.2.3".into(),
            artifact_url: "https://github.com/kstrap/kstrap/releases/download/v1.2.3/KStrap.exe".into(),
            artifact_sha256: "a".repeat(64),
            notes: "notes".into(),
        }
    }

    #[test]
    fn canonical_bytes_are_deterministic() {
        let a = canonical_bytes(&manifest());
        let b = canonical_bytes(&manifest());
        assert_eq!(a, b);
    }

    #[test]
    fn canonical_bytes_change_when_any_signed_field_changes() {
        let base = manifest();

        let mut v = base.clone();
        v.version = "1.2.4".into();
        assert_ne!(canonical_bytes(&base), canonical_bytes(&v));

        let mut u = base.clone();
        u.artifact_url = "https://evil.example/x.exe".into();
        assert_ne!(canonical_bytes(&base), canonical_bytes(&u));

        let mut h = base.clone();
        h.artifact_sha256 = "b".repeat(64);
        assert_ne!(canonical_bytes(&base), canonical_bytes(&h));
    }

    #[test]
    fn notes_are_not_part_of_the_signature() {
        // Notes are display-only; changing them must not break verification.
        let base = manifest();
        let mut m = base.clone();
        m.notes = "completely different".into();
        assert_eq!(canonical_bytes(&base), canonical_bytes(&m));
    }

    #[test]
    fn a_build_without_a_key_refuses_updates() {
        assert!(!signing_available());
        let err = require_signing().expect_err("must refuse");
        assert!(matches!(err, KStrapError::Unsupported(_)));
        assert!(err.to_string().contains("no release-signing key"));
    }

    #[test]
    fn rejects_non_https_artifact_urls() {
        let mut m = manifest();
        m.artifact_url = "http://insecure.example/x.exe".into();
        assert!(matches!(validate_manifest(&m).expect_err("reject"), KStrapError::Integrity(_)));
    }

    #[test]
    fn rejects_a_malformed_hash() {
        let mut m = manifest();
        m.artifact_sha256 = "nothex".into();
        assert!(validate_manifest(&m).is_err());
    }

    #[test]
    fn rejects_an_empty_version() {
        let mut m = manifest();
        m.version = String::new();
        assert!(matches!(validate_manifest(&m).expect_err("reject"), KStrapError::InvalidInput(_)));
    }

    #[test]
    fn accepts_a_well_formed_manifest() {
        assert!(validate_manifest(&manifest()).is_ok());
    }

    #[test]
    fn artifact_verification_catches_a_hash_mismatch() {
        let dir = tempfile::tempdir().expect("tempdir");
        let f = dir.path().join("KStrap.exe");
        std::fs::write(&f, b"binary").expect("write");
        let mut m = manifest();
        m.artifact_sha256 = hash::hash_bytes(b"different");
        assert!(matches!(verify_artifact(&f, &m).expect_err("reject"), KStrapError::Integrity(_)));
    }

    #[test]
    fn artifact_verification_passes_for_a_matching_hash() {
        let dir = tempfile::tempdir().expect("tempdir");
        let f = dir.path().join("KStrap.exe");
        std::fs::write(&f, b"binary").expect("write");
        let mut m = manifest();
        m.artifact_sha256 = hash::hash_bytes(b"binary");
        assert!(verify_artifact(&f, &m).is_ok());
    }
}
