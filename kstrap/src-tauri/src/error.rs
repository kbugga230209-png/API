// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! Typed error surface.
//!
//! Every command returns `Result<T, KStrapError>`. The frontend branches on
//! `code`, never on the prose in `message`, so codes are part of the API contract
//! and must not be renamed casually.

use serde::Serialize;
use thiserror::Error;

#[derive(Debug, Error, Serialize)]
#[serde(tag = "code", content = "message", rename_all = "snake_case")]
pub enum KStrapError {
    /// Something the user expects to exist was not found (Roblox, a file, a row).
    #[error("{0}")]
    NotFound(String),

    /// The OS refused access. Usually a permissions or elevation problem.
    #[error("{0}")]
    PermissionDenied(String),

    /// The operation is impossible on this system/build. Not an error in user code.
    #[error("{0}")]
    Unsupported(String),

    /// The frontend sent something the backend rejects. Always a programming bug.
    #[error("{0}")]
    InvalidInput(String),

    /// Filesystem or database failure.
    #[error("{0}")]
    Io(String),

    /// A hash or signature did not verify. Never silently ignored.
    #[error("{0}")]
    Integrity(String),

    /// Anything else. Message must be safe to show to a user.
    #[error("{0}")]
    Internal(String),
}

impl From<std::io::Error> for KStrapError {
    fn from(e: std::io::Error) -> Self {
        match e.kind() {
            std::io::ErrorKind::NotFound => KStrapError::NotFound(e.to_string()),
            std::io::ErrorKind::PermissionDenied => KStrapError::PermissionDenied(e.to_string()),
            _ => KStrapError::Io(e.to_string()),
        }
    }
}

impl From<rusqlite::Error> for KStrapError {
    fn from(e: rusqlite::Error) -> Self {
        KStrapError::Io(format!("database: {e}"))
    }
}

impl From<quick_xml::Error> for KStrapError {
    fn from(e: quick_xml::Error) -> Self {
        KStrapError::Internal(format!("xml: {e}"))
    }
}

pub type Result<T> = std::result::Result<T, KStrapError>;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serialises_as_tagged_code_and_message() {
        let err = KStrapError::NotFound("Roblox is not installed".into());
        let json = serde_json::to_value(&err).expect("serialisable");
        assert_eq!(json["code"], "not_found");
        assert_eq!(json["message"], "Roblox is not installed");
    }

    #[test]
    fn io_not_found_maps_to_not_found_code() {
        let io = std::io::Error::new(std::io::ErrorKind::NotFound, "missing");
        let err: KStrapError = io.into();
        assert!(matches!(err, KStrapError::NotFound(_)));
    }

    #[test]
    fn io_permission_maps_to_permission_denied_code() {
        let io = std::io::Error::new(std::io::ErrorKind::PermissionDenied, "nope");
        let err: KStrapError = io.into();
        assert!(matches!(err, KStrapError::PermissionDenied(_)));
    }

    #[test]
    fn every_variant_has_a_stable_code() {
        let cases = [
            (KStrapError::NotFound("x".into()), "not_found"),
            (KStrapError::PermissionDenied("x".into()), "permission_denied"),
            (KStrapError::Unsupported("x".into()), "unsupported"),
            (KStrapError::InvalidInput("x".into()), "invalid_input"),
            (KStrapError::Io("x".into()), "io"),
            (KStrapError::Integrity("x".into()), "integrity"),
            (KStrapError::Internal("x".into()), "internal"),
        ];
        for (err, code) in cases {
            let json = serde_json::to_value(&err).expect("serialisable");
            assert_eq!(json["code"], code);
        }
    }
}
