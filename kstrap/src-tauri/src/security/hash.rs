// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! SHA-256 helpers.
//!
//! The audited ecosystem mostly uses MD5 for manifest verification. MD5 is
//! collision-broken, and SHA-256 on a mod-sized bundle is not a measurable cost,
//! so KStrap standardises on SHA-256 and exposes no alternative.

use crate::error::{KStrapError, Result};
use sha2::{Digest, Sha256};
use std::fs::File;
use std::io::{BufReader, Read};
use std::path::Path;

/// Streaming hash of a file. Constant memory regardless of file size.
pub fn hash_file(path: &Path) -> Result<String> {
    let file = File::open(path)?;
    let mut reader = BufReader::with_capacity(64 * 1024, file);
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 64 * 1024];

    loop {
        let n = reader.read(&mut buf)?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }

    Ok(hex::encode(hasher.finalize()))
}

/// Hash of an in-memory buffer.
pub fn hash_bytes(bytes: &[u8]) -> String {
    hex::encode(Sha256::digest(bytes))
}

/// Constant-time-ish comparison of two hex digests.
///
/// Both inputs are lowercased first, because manifests written on Windows may
/// carry uppercase digests. Length mismatch is rejected before comparison.
pub fn digest_eq(a: &str, b: &str) -> bool {
    let (a, b) = (a.to_ascii_lowercase(), b.to_ascii_lowercase());
    if a.len() != b.len() || a.is_empty() {
        return false;
    }
    // Fold without early exit so timing does not leak the first differing byte.
    let mut diff = 0u8;
    for (x, y) in a.bytes().zip(b.bytes()) {
        diff |= x ^ y;
    }
    diff == 0
}

/// Verify a file against an expected digest, returning `Integrity` on mismatch.
pub fn verify_file(path: &Path, expected: &str) -> Result<()> {
    let actual = hash_file(path)?;
    if digest_eq(&actual, expected) {
        Ok(())
    } else {
        Err(KStrapError::Integrity(format!(
            "hash mismatch for {}: expected {expected}, got {actual}",
            path.display()
        )))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    #[test]
    fn hashes_the_empty_string_correctly() {
        // Well-known SHA-256 of the empty input.
        assert_eq!(
            hash_bytes(b""),
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
        );
    }

    #[test]
    fn hashes_abc_correctly() {
        assert_eq!(
            hash_bytes(b"abc"),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
    }

    #[test]
    fn file_hash_matches_buffer_hash_and_is_lowercase_hex() {
        let dir = tempfile::tempdir().expect("tempdir");
        let path = dir.path().join("bundle.bin");
        let payload = b"kstrap mod payload";
        File::create(&path)
            .expect("create")
            .write_all(payload)
            .expect("write");

        let from_file = hash_file(&path).expect("hash");
        assert_eq!(from_file, hash_bytes(payload));
        assert!(from_file.chars().all(|c| c.is_ascii_hexdigit() && !c.is_ascii_uppercase()));
        assert_eq!(from_file.len(), 64);
    }

    #[test]
    fn digest_eq_ignores_case() {
        assert!(digest_eq("ABCDEF", "abcdef"));
        assert!(digest_eq("abcdef", "abcdef"));
    }

    #[test]
    fn digest_eq_rejects_different_values() {
        assert!(!digest_eq("abcdef", "abcdee"));
        assert!(!digest_eq("abcdef", "abcde"));
        assert!(!digest_eq("", ""));
    }

    #[test]
    fn verify_file_accepts_matching_hash() {
        let dir = tempfile::tempdir().expect("tempdir");
        let path = dir.path().join("f.txt");
        std::fs::write(&path, b"hello").expect("write");
        let expected = hash_bytes(b"hello");
        assert!(verify_file(&path, &expected).is_ok());
    }

    #[test]
    fn verify_file_rejects_tampered_content() {
        let dir = tempfile::tempdir().expect("tempdir");
        let path = dir.path().join("f.txt");
        std::fs::write(&path, b"tampered").expect("write");
        let expected = hash_bytes(b"hello");
        let err = verify_file(&path, &expected).expect_err("must fail");
        assert!(matches!(err, KStrapError::Integrity(_)));
    }

    #[test]
    fn missing_file_is_not_found_not_integrity() {
        let dir = tempfile::tempdir().expect("tempdir");
        let err = hash_file(&dir.path().join("nope")).expect_err("must fail");
        assert!(matches!(err, KStrapError::NotFound(_)));
    }
}
