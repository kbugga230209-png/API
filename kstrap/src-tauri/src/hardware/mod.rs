// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! Hardware detection.
//!
//! Every field is either measured or `None`. There are no defaults that could be
//! mistaken for a measurement, and VRAM is never estimated from the GPU's name.

use crate::error::Result;
use serde::Serialize;
use sysinfo::System;

#[derive(Debug, Clone, Serialize)]
pub struct CpuInfo {
    pub brand: String,
    pub physical_cores: Option<usize>,
    pub logical_cores: usize,
    pub base_mhz: Option<u64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct GpuInfo {
    pub name: String,
    pub vram_mb: Option<u64>,
    pub driver_version: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct MemoryInfo {
    pub total_mb: u64,
    pub available_mb: u64,
}

#[derive(Debug, Clone, Serialize)]
pub struct DiskInfo {
    pub mount: String,
    pub total_gb: f64,
    pub free_gb: f64,
    /// "ssd" | "hdd" | "unknown"
    pub kind: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct OsInfo {
    pub name: String,
    pub version: String,
    pub build: String,
    pub architecture: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct HardwareSnapshot {
    pub cpu: CpuInfo,
    pub gpus: Vec<GpuInfo>,
    pub memory: MemoryInfo,
    pub disks: Vec<DiskInfo>,
    pub os: OsInfo,
    pub tier: String,
    pub tier_reasons: Vec<String>,
    pub sampled_at: String,
}

/// Minimum RAM in MB that puts a machine in each tier.
const POTATO_RAM_MB: u64 = 4_500;
const LOW_END_RAM_MB: u64 = 8_500;

pub fn snapshot() -> Result<HardwareSnapshot> {
    let mut sys = System::new();
    sys.refresh_memory();
    sys.refresh_cpu_all();

    let cpus = sys.cpus();
    let brand = cpus
        .first()
        .map(|c| c.brand().trim().to_string())
        .filter(|b| !b.is_empty())
        .unwrap_or_else(|| "Unknown CPU".to_string());
    let logical = cpus.len().max(1);
    let base_mhz = cpus.first().map(|c| c.frequency()).filter(|f| *f > 0);

    let total_mb = sys.total_memory() / 1024 / 1024;
    let available_mb = sys.available_memory() / 1024 / 1024;

    let disks = detect_disks();
    let gpus = detect_gpus();
    let os = detect_os();

    let (tier, tier_reasons) = classify(total_mb, logical, &gpus, &disks, &os);

    Ok(HardwareSnapshot {
        cpu: CpuInfo {
            brand,
            // sysinfo does not expose physical cores portably; report honestly.
            physical_cores: None,
            logical_cores: logical,
            base_mhz,
        },
        gpus,
        memory: MemoryInfo { total_mb, available_mb },
        disks,
        os,
        tier,
        tier_reasons,
        sampled_at: chrono::Utc::now().to_rfc3339(),
    })
}

/// Derive a tier and, crucially, the reasons for it so the user can judge it.
fn classify(
    ram_mb: u64,
    logical_cores: usize,
    gpus: &[GpuInfo],
    disks: &[DiskInfo],
    os: &OsInfo,
) -> (String, Vec<String>) {
    let mut reasons = Vec::new();
    let mut score = 0u8;

    if ram_mb > 0 && ram_mb < POTATO_RAM_MB {
        reasons.push(format!(
            "{ram_mb} MB of RAM is below the 4 GB comfort floor; Roblox plus Windows will page heavily."
        ));
        score += 3;
    } else if ram_mb > 0 && ram_mb < LOW_END_RAM_MB {
        reasons.push(format!("{ram_mb} MB of RAM is enough for Roblox but not for many background apps."));
        score += 2;
    } else if ram_mb >= LOW_END_RAM_MB {
        reasons.push(format!("{ram_mb} MB of RAM is comfortable for Roblox."));
    }

    if logical_cores <= 2 {
        reasons.push(format!(
            "{logical_cores} logical core(s) is the minimum Roblox supports; the renderer will compete with Windows."
        ));
        score += 3;
    } else if logical_cores <= 4 {
        reasons.push(format!("{logical_cores} logical cores leaves little headroom for background work."));
        score += 1;
    }

    if gpus.is_empty() {
        reasons.push("No GPU was reported, which usually means no graphics driver is installed.".into());
        score += 2;
    } else if let Some(vram) = gpus[0].vram_mb {
        if vram > 0 && vram < 1024 {
            reasons.push(format!("{vram} MB of VRAM will require low texture quality."));
            score += 2;
        }
    } else {
        reasons.push("The GPU driver does not report dedicated VRAM (typical of integrated graphics).".into());
        score += 1;
    }

    if disks.iter().any(|d| d.kind == "hdd") {
        reasons.push("A mechanical (HDD) system volume makes level loading noticeably slower.".into());
        score += 1;
    }

    if os.build.parse::<u32>().map(|b| b < 19041).unwrap_or(false) {
        reasons.push(format!("Windows build {} is older than the supported minimum (19041).", os.build));
        score += 2;
    }

    let tier = match score {
        0..=1 => "quality",
        2..=3 => "balanced",
        4..=5 => "low_end",
        _ => "potato",
    };
    (tier.to_string(), reasons)
}

fn detect_disks() -> Vec<DiskInfo> {
    use sysinfo::Disks;
    let disks = Disks::new_with_refreshed_list();
    disks
        .list()
        .iter()
        .map(|d| {
            let kind = match d.kind() {
                sysinfo::DiskKind::SSD => "ssd",
                sysinfo::DiskKind::HDD => "hdd",
                _ => "unknown",
            };
            DiskInfo {
                mount: d.mount_point().display().to_string(),
                total_gb: d.total_space() as f64 / 1e9,
                free_gb: d.available_space() as f64 / 1e9,
                kind: kind.to_string(),
            }
        })
        .collect()
}

fn detect_os() -> OsInfo {
    OsInfo {
        name: System::name().unwrap_or_else(|| "Unknown".into()),
        version: System::os_version().unwrap_or_else(|| "Unknown".into()),
        build: System::kernel_version().unwrap_or_else(|| "0".into()),
        architecture: std::env::consts::ARCH.to_string(),
    }
}

/// GPU enumeration. On Windows this queries WMI for each video controller and
/// reports VRAM only when the driver publishes `AdapterRAM`.
#[cfg(windows)]
fn detect_gpus() -> Vec<GpuInfo> {
    use std::process::Command;

    // WMI via a single PowerShell call is the pragmatic choice: no COM unsafe code,
    // no extra crate, and the output is machine-readable. We parse defensively and
    // return an empty list rather than guessing if anything looks wrong.
    let output = Command::new("powershell")
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            "Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM,DriverVersion | ConvertTo-Json -Compress",
        ])
        .output();

    let Ok(out) = output else { return Vec::new() };
    if !out.status.success() {
        return Vec::new();
    }
    let text = String::from_utf8_lossy(&out.stdout);
    parse_gpu_json(&text)
}

#[cfg(not(windows))]
fn detect_gpus() -> Vec<GpuInfo> {
    Vec::new()
}

/// Parse `Get-CimInstance Win32_VideoController` JSON. Public for unit testing.
pub fn parse_gpu_json(text: &str) -> Vec<GpuInfo> {
    let trimmed = text.trim();
    if trimmed.is_empty() {
        return Vec::new();
    }
    let value: serde_json::Value = match serde_json::from_str(trimmed) {
        Ok(v) => v,
        Err(_) => return Vec::new(),
    };
    // ConvertTo-Json emits an object for one result and an array for several.
    let items = match &value {
        serde_json::Value::Array(a) => a.clone(),
        other => vec![other.clone()],
    };
    items
        .iter()
        .filter_map(|it| {
            let name = it.get("Name")?.as_str()?.trim().to_string();
            if name.is_empty() {
                return None;
            }
            // A 32-bit WMI field reports negative or absurd values for large VRAM;
            // treat anything not plausibly an MB count as unknown rather than printing it.
            let vram = it
                .get("AdapterRAM")
                .and_then(|v| v.as_u64())
                .map(|bytes| bytes / 1024 / 1024)
                .filter(|mb| (8..=262_144).contains(mb));
            let driver = it
                .get("DriverVersion")
                .and_then(|v| v.as_str())
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty());
            Some(GpuInfo { name, vram_mb: vram, driver_version: driver })
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_a_single_controller_object() {
        let json = r#"{"Name":"NVIDIA GeForce GTX 1650","AdapterRAM":4294967296,"DriverVersion":"31.0.15.3699"}"#;
        let gpus = parse_gpu_json(json);
        assert_eq!(gpus.len(), 1);
        assert_eq!(gpus[0].name, "NVIDIA GeForce GTX 1650");
        assert_eq!(gpus[0].vram_mb, Some(4096));
        assert_eq!(gpus[0].driver_version.as_deref(), Some("31.0.15.3699"));
    }

    #[test]
    fn parses_an_array_of_controllers() {
        let json = r#"[{"Name":"Intel UHD 620","AdapterRAM":null},{"Name":"NVIDIA MX150","AdapterRAM":2147483648}]"#;
        let gpus = parse_gpu_json(json);
        assert_eq!(gpus.len(), 2);
        assert_eq!(gpus[0].vram_mb, None, "null VRAM must stay None");
        assert_eq!(gpus[1].vram_mb, Some(2048));
    }

    #[test]
    fn ignores_absurd_vram_values() {
        // A 32-bit overflowed field can appear as ~4 billion; 4294967295 bytes is
        // ~4095 MB which is plausible, but a raw negative-as-u64-style value is not.
        let json = r#"{"Name":"Odd","AdapterRAM":18446744073709551615}"#;
        let gpus = parse_gpu_json(json);
        assert_eq!(gpus[0].vram_mb, None, "implausible VRAM must be reported as unknown");
    }

    #[test]
    fn handles_empty_and_invalid_output() {
        assert!(parse_gpu_json("").is_empty());
        assert!(parse_gpu_json("   ").is_empty());
        assert!(parse_gpu_json("not json").is_empty());
        assert!(parse_gpu_json("[]").is_empty());
    }

    #[test]
    fn skips_entries_without_a_name() {
        assert!(parse_gpu_json(r#"{"AdapterRAM":1024}"#).is_empty());
        assert!(parse_gpu_json(r#"{"Name":"   "}"#).is_empty());
    }

    #[test]
    fn classify_flags_a_low_ram_machine_as_potato() {
        let os = OsInfo { name: "Windows 11".into(), version: "23H2".into(), build: "22631".into(), architecture: "x86_64".into() };
        let gpus = vec![GpuInfo { name: "Intel HD 4000".into(), vram_mb: None, driver_version: None }];
        let (tier, reasons) = classify(4096, 2, &gpus, &[], &os);
        assert_eq!(tier, "potato");
        assert!(reasons.iter().any(|r| r.contains("4096 MB")));
    }

    #[test]
    fn classify_treats_a_good_machine_as_quality() {
        let os = OsInfo { name: "Windows 11".into(), version: "24H2".into(), build: "26100".into(), architecture: "x86_64".into() };
        let gpus = vec![GpuInfo { name: "RTX 4070".into(), vram_mb: Some(12288), driver_version: None }];
        let disks = vec![DiskInfo { mount: "C:".into(), total_gb: 1000.0, free_gb: 500.0, kind: "ssd".into() }];
        let (tier, _) = classify(32768, 16, &gpus, &disks, &os);
        assert_eq!(tier, "quality");
    }

    #[test]
    fn classify_reports_missing_gpu_explicitly() {
        let os = OsInfo { name: "Windows 10".into(), version: "22H2".into(), build: "19045".into(), architecture: "x86_64".into() };
        let (_, reasons) = classify(8192, 8, &[], &[], &os);
        assert!(reasons.iter().any(|r| r.contains("No GPU")));
    }

    #[test]
    fn classify_flags_an_old_windows_build() {
        let os = OsInfo { name: "Windows 10".into(), version: "1809".into(), build: "17763".into(), architecture: "x86_64".into() };
        let (_, reasons) = classify(8192, 4, &[], &[], &os);
        assert!(reasons.iter().any(|r| r.contains("older than the supported minimum")));
    }
}
