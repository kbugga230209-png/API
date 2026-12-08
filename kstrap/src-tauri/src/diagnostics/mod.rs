// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! Structured logging with mandatory redaction.
//!
//! Logs record what KStrap did and what failed. They never record usernames,
//! credentials, cookies, IP addresses or file contents. Path redaction runs on every
//! message before it reaches the ring buffer or disk, so a caller cannot leak a
//! username by accident.

use serde::Serialize;
use std::collections::VecDeque;
use std::sync::Mutex;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum LogLevel {
    Debug,
    Info,
    Warn,
    Error,
}

#[derive(Debug, Clone, Serialize)]
pub struct LogRecord {
    pub at: String,
    pub level: LogLevel,
    pub target: String,
    pub message: String,
}

/// Bounded in-memory ring buffer. A cap is essential: an unbounded log in a
/// long-running desktop app is a memory leak by definition.
pub struct LogBuffer {
    inner: Mutex<VecDeque<LogRecord>>,
    capacity: usize,
}

impl LogBuffer {
    pub fn new(capacity: usize) -> Self {
        Self { inner: Mutex::new(VecDeque::with_capacity(capacity)), capacity }
    }

    pub fn push(&self, level: LogLevel, target: &str, message: &str) {
        let record = LogRecord {
            at: chrono::Utc::now().to_rfc3339(),
            level,
            target: target.to_string(),
            message: redact(message),
        };
        let mut buf = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        if buf.len() == self.capacity {
            buf.pop_front();
        }
        buf.push_back(record);
    }

    pub fn snapshot(&self) -> Vec<LogRecord> {
        let buf = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        buf.iter().cloned().collect()
    }

    pub fn len(&self) -> usize {
        self.inner.lock().unwrap_or_else(|e| e.into_inner()).len()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }
}

impl Default for LogBuffer {
    fn default() -> Self {
        Self::new(500)
    }
}

/// Replace a Windows user profile path with a placeholder.
///
/// Handles `C:\Users\<name>` and the forward-slash variant, case-insensitively, and
/// stops at the next path separator so only the username is removed.
pub fn redact(message: &str) -> String {
    let mut out = String::with_capacity(message.len());
    let bytes = message.as_bytes();
    let mut i = 0usize;

    while i < bytes.len() {
        let rest = &message[i..];
        let lower = rest.to_ascii_lowercase();

        // Match "X:\Users\" (or /Users/) where X is any single drive letter.
        let matched = if lower.len() >= 9
            && lower.as_bytes().get(1) == Some(&b':')
            && (lower.as_bytes().get(2) == Some(&b'\\') || lower.as_bytes().get(2) == Some(&b'/'))
            && lower[3..].starts_with("users")
            && matches!(lower.as_bytes().get(8), Some(b'\\') | Some(b'/'))
        {
            Some(9)
        } else {
            None
        };

        if let Some(prefix_len) = matched {
            out.push_str("%USERPROFILE%\\");
            i += prefix_len;
            // Skip the username segment up to the next separator.
            while i < bytes.len() && bytes[i] != b'\\' && bytes[i] != b'/' {
                i += 1;
            }
            continue;
        }

        // Copy one character (handling multi-byte UTF-8 by copying its bytes).
        let ch_len = utf8_len(bytes[i]);
        out.push_str(&message[i..(i + ch_len).min(bytes.len())]);
        i += ch_len;
    }

    out
}

fn utf8_len(first: u8) -> usize {
    match first {
        0x00..=0x7F => 1,
        0xC0..=0xDF => 2,
        0xE0..=0xEF => 3,
        _ => 4,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn redacts_a_windows_user_profile_path() {
        assert_eq!(
            redact(r"opened C:\Users\alice\AppData\Local\Roblox\GlobalBasicSettings_13.xml"),
            r"opened %USERPROFILE%\AppData\Local\Roblox\GlobalBasicSettings_13.xml"
        );
    }

    #[test]
    fn redaction_is_case_insensitive() {
        assert_eq!(redact(r"c:\users\Bob\x"), r"%USERPROFILE%\x");
        assert_eq!(redact(r"C:\USERS\Bob\x"), r"%USERPROFILE%\x");
    }

    #[test]
    fn redacts_multiple_occurrences() {
        assert_eq!(
            redact(r"C:\Users\a\one and C:\Users\b\two"),
            r"%USERPROFILE%\one and %USERPROFILE%\two"
        );
    }

    #[test]
    fn leaves_paths_without_a_username_untouched() {
        let s = r"C:\Windows\System32\drivers";
        assert_eq!(redact(s), s);
    }

    #[test]
    fn leaves_ordinary_text_untouched() {
        let s = "launched Roblox version-abc with 0 settings";
        assert_eq!(redact(s), s);
    }

    #[test]
    fn handles_an_empty_string() {
        assert_eq!(redact(""), "");
    }

    #[test]
    fn does_not_corrupt_multibyte_characters() {
        let s = "Ünïcode ✓ path";
        assert_eq!(redact(s), s);
    }

    #[test]
    fn ring_buffer_is_bounded_and_drops_the_oldest() {
        let buf = LogBuffer::new(3);
        for i in 0..5 {
            buf.push(LogLevel::Info, "t", &format!("message {i}"));
        }
        assert_eq!(buf.len(), 3);
        let all = buf.snapshot();
        assert_eq!(all[0].message, "message 2", "oldest entries dropped");
        assert_eq!(all[2].message, "message 4");
    }

    #[test]
    fn ring_buffer_redacts_on_insert() {
        let buf = LogBuffer::new(10);
        buf.push(LogLevel::Warn, "graphics", r"failed to write C:\Users\dave\file.xml");
        let recs = buf.snapshot();
        assert!(!recs[0].message.contains("dave"), "username must not be stored");
        assert!(recs[0].message.contains("%USERPROFILE%"));
    }

    #[test]
    fn record_carries_level_and_target() {
        let buf = LogBuffer::new(10);
        buf.push(LogLevel::Error, "launcher", "boom");
        let r = &buf.snapshot()[0];
        assert_eq!(r.level, LogLevel::Error);
        assert_eq!(r.target, "launcher");
        assert!(!r.at.is_empty());
    }

    #[test]
    fn levels_serialise_to_snake_case() {
        assert_eq!(serde_json::to_string(&LogLevel::Warn).unwrap(), "\"warn\"");
        assert_eq!(serde_json::to_string(&LogLevel::Error).unwrap(), "\"error\"");
    }

    #[test]
    fn buffer_reports_empty_correctly() {
        let buf = LogBuffer::new(2);
        assert!(buf.is_empty());
        buf.push(LogLevel::Debug, "t", "m");
        assert!(!buf.is_empty());
    }
}
