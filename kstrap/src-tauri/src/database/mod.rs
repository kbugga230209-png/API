// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! Local SQLite storage.
//!
//! WAL mode, foreign keys on, migrations applied on open. The database holds only
//! KStrap's own data: profiles, launch history, snapshot metadata, installed mods and
//! diagnostics. Nothing here is uploaded anywhere.

use crate::error::{KStrapError, Result};
use rusqlite::Connection;
use std::path::PathBuf;

/// Current schema version. Bump when adding a migration.
pub const SCHEMA_VERSION: i64 = 1;

pub fn db_path() -> Result<PathBuf> {
    let base = dirs::config_dir()
        .ok_or_else(|| KStrapError::NotFound("could not resolve %APPDATA%".into()))?;
    let dir = base.join("KStrap");
    std::fs::create_dir_all(&dir)?;
    Ok(dir.join("kstrap.db"))
}

/// Open (creating if needed) the database and run migrations.
pub fn open() -> Result<Connection> {
    let path = db_path()?;
    let conn = Connection::open(path)?;
    conn.pragma_update(None, "journal_mode", "WAL")?;
    conn.pragma_update(None, "foreign_keys", "ON")?;
    migrate(&conn)?;
    Ok(conn)
}

/// Apply migrations idempotently. Safe to call on every open.
pub fn migrate(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        r#"
        CREATE TABLE IF NOT EXISTS schema_version (
            version INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS launch_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            started_at TEXT NOT NULL,
            ended_at TEXT,
            version_guid TEXT NOT NULL,
            target TEXT NOT NULL,
            exit_code INTEGER,
            duration_ms INTEGER
        );

        CREATE TABLE IF NOT EXISTS snapshots (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            created_at TEXT NOT NULL,
            label TEXT NOT NULL,
            manifest_json TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS installed_mods (
            slug TEXT PRIMARY KEY,
            version TEXT NOT NULL,
            installed_at TEXT NOT NULL,
            files_json TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_launch_history_started
            ON launch_history (started_at DESC);
        "#,
    )?;

    let current: Option<i64> = conn
        .query_row("SELECT version FROM schema_version LIMIT 1", [], |r| r.get(0))
        .ok();

    match current {
        None => {
            conn.execute("INSERT INTO schema_version (version) VALUES (?1)", [SCHEMA_VERSION])?;
        }
        Some(v) if v < SCHEMA_VERSION => {
            // Future migrations are applied here in order. Version 1 is the baseline,
            // so there is nothing to do yet beyond recording the upgrade.
            conn.execute("UPDATE schema_version SET version = ?1", [SCHEMA_VERSION])?;
        }
        Some(_) => {}
    }

    Ok(())
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct LaunchHistoryEntry {
    pub id: i64,
    pub started_at: String,
    pub ended_at: Option<String>,
    pub version_guid: String,
    pub target: String,
    pub exit_code: Option<i32>,
    pub duration_ms: Option<i64>,
}

pub fn record_launch(conn: &Connection, version_guid: &str, target: &str) -> Result<i64> {
    conn.execute(
        "INSERT INTO launch_history (started_at, version_guid, target) VALUES (?1, ?2, ?3)",
        rusqlite::params![chrono::Utc::now().to_rfc3339(), version_guid, target],
    )?;
    Ok(conn.last_insert_rowid())
}

pub fn recent_launches(conn: &Connection, limit: u32) -> Result<Vec<LaunchHistoryEntry>> {
    let mut stmt = conn.prepare(
        "SELECT id, started_at, ended_at, version_guid, target, exit_code, duration_ms
         FROM launch_history ORDER BY id DESC LIMIT ?1",
    )?;
    let rows = stmt.query_map([limit], |r| {
        Ok(LaunchHistoryEntry {
            id: r.get(0)?,
            started_at: r.get(1)?,
            ended_at: r.get(2)?,
            version_guid: r.get(3)?,
            target: r.get(4)?,
            exit_code: r.get(5)?,
            duration_ms: r.get(6)?,
        })
    })?;
    Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
}

pub fn installed_mod_slugs(conn: &Connection) -> Result<Vec<String>> {
    let mut stmt = conn.prepare("SELECT slug FROM installed_mods")?;
    let rows = stmt.query_map([], |r| r.get::<_, String>(0))?;
    Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
}

pub fn snapshot_count(conn: &Connection) -> Result<i64> {
    Ok(conn.query_row("SELECT COUNT(*) FROM snapshots", [], |r| r.get(0))?)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mem() -> Connection {
        let c = Connection::open_in_memory().expect("open");
        c.pragma_update(None, "foreign_keys", "ON").expect("fk");
        migrate(&c).expect("migrate");
        c
    }

    #[test]
    fn migrate_is_idempotent() {
        let c = mem();
        migrate(&c).expect("second migrate");
        migrate(&c).expect("third migrate");
        let v: i64 = c.query_row("SELECT version FROM schema_version", [], |r| r.get(0)).expect("ver");
        assert_eq!(v, SCHEMA_VERSION);
    }

    #[test]
    fn creates_every_expected_table() {
        let c = mem();
        for table in ["schema_version", "launch_history", "snapshots", "installed_mods", "settings"] {
            let n: i64 = c
                .query_row(
                    "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name=?1",
                    [table],
                    |r| r.get(0),
                )
                .expect("count");
            assert_eq!(n, 1, "missing table {table}");
        }
    }

    #[test]
    fn records_and_reads_back_a_launch() {
        let c = mem();
        let id = record_launch(&c, "version-abc", "player").expect("record");
        assert!(id > 0);

        let rows = recent_launches(&c, 10).expect("read");
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].version_guid, "version-abc");
        assert_eq!(rows[0].target, "player");
        assert_eq!(rows[0].exit_code, None, "a launch with no exit is still running");
    }

    #[test]
    fn recent_launches_respects_the_limit_and_orders_newest_first() {
        let c = mem();
        for i in 0..5 {
            record_launch(&c, &format!("version-{i}"), "player").expect("record");
        }
        let rows = recent_launches(&c, 3).expect("read");
        assert_eq!(rows.len(), 3);
        assert_eq!(rows[0].version_guid, "version-4", "newest first");
    }

    #[test]
    fn recent_launches_on_an_empty_table_is_empty_not_an_error() {
        let c = mem();
        assert!(recent_launches(&c, 10).expect("read").is_empty());
    }

    #[test]
    fn installed_mods_starts_empty_and_round_trips() {
        let c = mem();
        assert!(installed_mod_slugs(&c).expect("read").is_empty());

        c.execute(
            "INSERT INTO installed_mods (slug, version, installed_at, files_json) VALUES (?1,?2,?3,?4)",
            rusqlite::params!["cursor-pack", "1.0.0", "2026-12-08T00:00:00Z", "[]"],
        )
        .expect("insert");

        assert_eq!(installed_mod_slugs(&c).expect("read"), vec!["cursor-pack"]);
    }

    #[test]
    fn snapshot_count_starts_at_zero() {
        let c = mem();
        assert_eq!(snapshot_count(&c).expect("count"), 0);
    }

    #[test]
    fn duplicate_mod_slug_is_rejected_by_the_primary_key() {
        let c = mem();
        let insert = |slug: &str| {
            c.execute(
                "INSERT INTO installed_mods (slug, version, installed_at, files_json) VALUES (?1,'1','now','[]')",
                [slug],
            )
        };
        assert!(insert("x").is_ok());
        assert!(insert("x").is_err(), "primary key must prevent duplicates");
    }
}
