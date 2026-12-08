// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! Performance monitoring and the destructive-action guard.

pub mod guard;
pub mod profiles;

use crate::error::Result;
use serde::Serialize;
use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};

#[derive(Debug, Clone, Serialize)]
pub struct ProcessStats {
    pub name: String,
    pub pid: u32,
    pub memory_mb: f64,
    pub cpu_pct: f64,
}

#[derive(Debug, Clone, Serialize)]
pub struct GpuStats {
    pub utilization_pct: Option<f64>,
    pub dedicated_mb: Option<u64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct PerformanceSnapshot {
    pub cpu_total_pct: f64,
    pub ram_used_mb: u64,
    pub ram_total_mb: u64,
    pub ram_available_mb: u64,
    /// `None` when no driver counters are available. Never estimated.
    pub gpu: Option<GpuStats>,
    pub roblox: Option<ProcessStats>,
    pub top_background: Vec<ProcessStats>,
    pub sampled_at: String,
}

/// Take one sample. Allocation-light and bounded: at most 5 background processes.
pub fn snapshot() -> Result<PerformanceSnapshot> {
    let mut sys = System::new();
    sys.refresh_cpu_usage();
    sys.refresh_memory();
    sys.refresh_processes_specifics(
        ProcessesToUpdate::All,
        true,
        ProcessRefreshKind::new()
            .with_memory(UpdateKind::OnlyIfNotSet)
            .with_cpu(),
    );

    let cpu_total: f64 = {
        let cpus = sys.cpus();
        if cpus.is_empty() {
            0.0
        } else {
            cpus.iter().map(|c| c.cpu_usage() as f64).sum::<f64>() / cpus.len() as f64
        }
    };

    let mut roblox: Option<ProcessStats> = None;
    let mut background: Vec<ProcessStats> = Vec::new();

    for (pid, proc_) in sys.processes() {
        let name = proc_.name().to_string_lossy().to_string();
        let stats = ProcessStats {
            name: name.clone(),
            pid: pid.as_u32(),
            memory_mb: proc_.memory() as f64 / 1024.0 / 1024.0,
            cpu_pct: proc_.cpu_usage() as f64,
        };

        if is_roblox_player(&name) {
            roblox = Some(stats);
        } else {
            background.push(stats);
        }
    }

    background.sort_by(|a, b| b.memory_mb.total_cmp(&a.memory_mb));
    background.truncate(5);

    Ok(PerformanceSnapshot {
        cpu_total_pct: round1(cpu_total),
        ram_used_mb: sys.used_memory() / 1024 / 1024,
        ram_total_mb: sys.total_memory() / 1024 / 1024,
        ram_available_mb: sys.available_memory() / 1024 / 1024,
        gpu: gpu_stats(),
        roblox,
        top_background: background,
        sampled_at: chrono::Utc::now().to_rfc3339(),
    })
}

fn round1(v: f64) -> f64 {
    (v * 10.0).round() / 10.0
}

/// The player process is `RobloxPlayerBeta.exe`. Studio is deliberately *not*
/// treated as Roblox for monitoring purposes: its resource profile is different
/// and conflating them would mislead the user's profile choice.
pub fn is_roblox_player(name: &str) -> bool {
    name.eq_ignore_ascii_case("RobloxPlayerBeta")
        || name.eq_ignore_ascii_case("RobloxPlayerBeta.exe")
}

/// GPU utilisation requires vendor/driver performance counters.
///
/// We return `None` unless a real counter can be read. Fabricating a plausible
/// figure from CPU load would be the single most dishonest thing this app could do.
fn gpu_stats() -> Option<GpuStats> {
    // Implemented on Windows via GPUEngine counters in a later phase; until that is
    // verified against real hardware, report absence rather than a guess.
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn recognises_the_player_process() {
        assert!(is_roblox_player("RobloxPlayerBeta"));
        assert!(is_roblox_player("RobloxPlayerBeta.exe"));
        assert!(is_roblox_player("robloxplayerbeta.EXE"));
    }

    #[test]
    fn does_not_confuse_studio_with_the_player() {
        assert!(!is_roblox_player("RobloxStudioBeta"));
        assert!(!is_roblox_player("RobloxStudioBeta.exe"));
    }

    #[test]
    fn rejects_lookalike_names() {
        assert!(!is_roblox_player("RobloxPlayerBetaHelper"));
        assert!(!is_roblox_player("notrobloxplayerbeta"));
    }

    #[test]
    fn snapshot_is_self_consistent() {
        let s = snapshot().expect("snapshot");
        assert!(s.cpu_total_pct >= 0.0 && s.cpu_total_pct <= 100.0);
        assert!(s.ram_total_mb > 0);
        assert!(s.ram_used_mb <= s.ram_total_mb);
        assert!(s.top_background.len() <= 5);
    }

    #[test]
    fn gpu_is_absent_rather_than_invented() {
        // Until counters are verified, the field must be None, not a number.
        assert!(gpu_stats().is_none());
    }

    #[test]
    fn background_list_is_sorted_by_memory_descending() {
        let s = snapshot().expect("snapshot");
        for w in s.top_background.windows(2) {
            assert!(w[0].memory_mb >= w[1].memory_mb);
        }
    }
}
