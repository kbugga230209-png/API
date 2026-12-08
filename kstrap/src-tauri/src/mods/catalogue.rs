// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! The bundled mod catalogue.
//!
//! Deliberately empty in this milestone. The catalogue is compiled into the binary
//! rather than fetched from the network, so a compromised catalogue host cannot push
//! content at users — but that also means a release must only contain entries that
//! were individually reviewed, hashed and licence-checked. Ship-time over ship-fast:
//! an empty catalogue is honest; invented entries would not be.

use super::ModStatus;

/// Reviewed entries. Each must have a real SHA-256 and a real source repository.
pub static CATALOGUE: &[super::ModManifest] = &[];

/// Catalogue with install status resolved against the local database.
pub fn list(installed: &[String]) -> Vec<super::ModEntry> {
    CATALOGUE
        .iter()
        .map(|m| {
            let status = if installed.iter().any(|s| s == &m.slug) {
                ModStatus::Installed
            } else {
                ModStatus::Available
            };
            m.to_entry(status)
        })
        .collect()
}

pub fn find(slug: &str) -> Option<&'static super::ModManifest> {
    CATALOGUE.iter().find(|m| m.slug == slug)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_empty_catalogue_lists_nothing_rather_than_inventing_entries() {
        assert!(list(&[]).is_empty());
    }

    #[test]
    fn lookup_of_an_unknown_slug_returns_none() {
        assert!(find("does-not-exist").is_none());
    }

    #[test]
    fn every_bundled_entry_would_validate() {
        // Guards against a future entry being added without passing the policy check.
        for m in CATALOGUE {
            assert!(m.validate().is_ok(), "entry '{}' fails validation", m.slug);
            assert!(!m.sha256.is_empty(), "entry '{}' has no bundle hash", m.slug);
            assert!(m.source_url.starts_with("https://"), "entry '{}' needs an https source", m.slug);
        }
    }

    #[test]
    fn no_bundled_entry_may_target_client_code() {
        // A structural assertion for future maintainers: client_assets is permitted,
        // but no entry may declare an executable file.
        for m in CATALOGUE {
            for f in &m.files {
                assert!(
                    !crate::security::paths::has_forbidden_extension(std::path::Path::new(&f.path)),
                    "entry '{}' declares executable file '{}'",
                    m.slug,
                    f.path
                );
            }
        }
    }
}
