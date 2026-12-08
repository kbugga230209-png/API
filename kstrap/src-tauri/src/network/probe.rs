// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! Actual network probing.
//!
//! Windows-specific probing uses `ping.exe` because it is present on every supported
//! build, requires no raw sockets (which need elevation), and cannot be exploited as
//! an injection vector: we pass a validated IP literal and fixed flags, never a shell
//! string. Non-Windows builds return empty results rather than pretending.

use super::{AdapterInfo, DnsResult};

/// Validate that a string is a literal IPv4 address before handing it to a probe.
///
/// This is the only thing standing between a compromised DHCP response and an
/// argument being passed to `ping.exe`, so it is strict: dotted quad, each octet
/// 0-255, no hostnames, no flags, no whitespace.
pub fn is_ipv4_literal(s: &str) -> bool {
    let parts: Vec<&str> = s.split('.').collect();
    if parts.len() != 4 {
        return false;
    }
    parts.iter().all(|p| {
        !p.is_empty()
            && p.len() <= 3
            && p.chars().all(|c| c.is_ascii_digit())
            && p.parse::<u16>().map(|n| n <= 255).unwrap_or(false)
    })
}

/// Adapters and their gateways. On Windows this reads WMI; elsewhere returns empty.
#[cfg(windows)]
pub fn adapters() -> Vec<AdapterInfo> {
    use std::process::Command;
    let output = Command::new("powershell")
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            "Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -ne $null } | Select-Object InterfaceAlias,InterfaceDescription,@{n='IPv4';e={$_.IPv4Address.IPAddress}},@{n='Gateway';e={$_.IPv4DefaultGateway.NextHop}} | ConvertTo-Json -Compress",
        ])
        .output();
    let Ok(out) = output else { return Vec::new() };
    if !out.status.success() {
        return Vec::new();
    }
    parse_adapters_json(&String::from_utf8_lossy(&out.stdout))
}

#[cfg(not(windows))]
pub fn adapters() -> Vec<AdapterInfo> {
    Vec::new()
}

pub fn parse_adapters_json(text: &str) -> Vec<AdapterInfo> {
    let Ok(value) = serde_json::from_str::<serde_json::Value>(text.trim()) else {
        return Vec::new();
    };
    let items = match &value {
        serde_json::Value::Array(a) => a.clone(),
        serde_json::Value::Null => return Vec::new(),
        other => vec![other.clone()],
    };
    items
        .iter()
        .filter_map(|it| {
            let name = it.get("InterfaceAlias")?.as_str()?.trim().to_string();
            if name.is_empty() {
                return None;
            }
            let desc = it
                .get("InterfaceDescription")
                .and_then(|v| v.as_str())
                .unwrap_or_default()
                .to_ascii_lowercase();
            let kind = if desc.contains("wi-fi") || desc.contains("wifi") || desc.contains("wireless") {
                "wifi"
            } else if desc.contains("ethernet") || desc.contains("realtek") || desc.contains("intel(r) i2") {
                "ethernet"
            } else {
                "other"
            };
            let ipv4 = it.get("IPv4").and_then(|v| v.as_str()).map(str::to_string);
            let gateway = it
                .get("Gateway")
                .and_then(|v| v.as_str())
                .map(str::to_string)
                .filter(|g| is_ipv4_literal(g));
            Some(AdapterInfo {
                name,
                kind: kind.to_string(),
                ipv4,
                gateway,
                link_speed_mbps: None,
            })
        })
        .collect()
}

/// Up to `count` round-trip times in milliseconds, successes only.
#[cfg(windows)]
pub fn ping_samples(target: &str, count: u32, timeout_ms: u32) -> Vec<f64> {
    use std::process::Command;

    // Refuse anything that is not a literal IPv4 address: this function must never
    // become a way to execute arbitrary commands.
    if !is_ipv4_literal(target) {
        return Vec::new();
    }

    let output = Command::new("ping")
        .args(["-n", &count.to_string(), "-w", &timeout_ms.to_string(), target])
        .output();
    let Ok(out) = output else { return Vec::new() };
    let text = String::from_utf8_lossy(&out.stdout);
    parse_ping_output(&text)
}

#[cfg(not(windows))]
pub fn ping_samples(_target: &str, _count: u32, _timeout_ms: u32) -> Vec<f64> {
    Vec::new()
}

/// Parse `time=23ms` / `time=23.4ms` / `time<1ms` tokens from ping output.
pub fn parse_ping_output(text: &str) -> Vec<f64> {
    let mut out = Vec::new();
    for token in text.split_whitespace() {
        let lower = token.to_ascii_lowercase();
        let Some(idx) = lower.find("time=") else { continue };
        let rest = &lower[idx + 5..];
        let numeric: String = rest
            .chars()
            .take_while(|c| c.is_ascii_digit() || *c == '.')
            .collect();
        if numeric.is_empty() {
            continue;
        }
        if let Ok(v) = numeric.parse::<f64>() {
            out.push(v);
        }
    }
    // `time=time<1ms` style output: treat a sub-millisecond reply as 1.
    if out.is_empty() && text.to_ascii_lowercase().contains("time<1ms") {
        out.push(1.0);
    }
    out
}

#[cfg(windows)]
pub fn dns_checks(names: &[&str]) -> Vec<DnsResult> {
    use std::net::ToSocketAddrs;
    names
        .iter()
        .map(|name| {
            let start = std::time::Instant::now();
            let resolved = name.to_socket_addrs().map(|mut it| it.next().is_some()).unwrap_or(false);
            let ms = start.elapsed().as_millis() as u64;
            DnsResult {
                resolver: "system".to_string(),
                name: (*name).to_string(),
                resolved,
                ms: resolved.then_some(ms),
                addresses: Vec::new(),
            }
        })
        .collect()
}

#[cfg(not(windows))]
pub fn dns_checks(_names: &[&str]) -> Vec<DnsResult> {
    Vec::new()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_valid_ipv4_literals() {
        for ip in ["1.1.1.1", "8.8.8.8", "192.168.1.1", "0.0.0.0", "255.255.255.255"] {
            assert!(is_ipv4_literal(ip), "{ip}");
        }
    }

    #[test]
    fn rejects_out_of_range_octets() {
        for ip in ["256.1.1.1", "1.1.1.256", "999.999.999.999"] {
            assert!(!is_ipv4_literal(ip), "{ip}");
        }
    }

    #[test]
    fn rejects_hostnames_and_flags() {
        // The security-critical cases: anything that could become a ping.exe argument.
        for bad in [
            "example.com",
            "-t",
            "1.1.1.1 -t",
            "1.1.1.1; rm -rf /",
            "1.1.1",
            "1.1.1.1.1",
            "",
        ] {
            assert!(!is_ipv4_literal(bad), "{bad} must be rejected");
        }
    }

    #[test]
    fn ping_samples_refuses_a_non_literal_target() {
        // Even on a platform with no real ping, the guard must reject first.
        assert!(ping_samples("example.com", 1, 100).is_empty());
        assert!(ping_samples("-t", 1, 100).is_empty());
    }

    #[test]
    fn parses_typical_windows_ping_output() {
        let out = "Reply from 1.1.1.1: bytes=32 time=12ms TTL=57\r\n\
                   Reply from 1.1.1.1: bytes=32 time=14ms TTL=57\r\n\
                   Reply from 1.1.1.1: bytes=32 time<1ms TTL=57";
        let s = parse_ping_output(out);
        assert_eq!(s, vec![12.0, 14.0]);
    }

    #[test]
    fn parses_decimal_times() {
        let out = "Reply from 8.8.8.8: bytes=32 time=23.4ms TTL=118";
        assert_eq!(parse_ping_output(out), vec![23.4]);
    }

    #[test]
    fn handles_sub_millisecond_only_output() {
        assert_eq!(parse_ping_output("Reply from 192.168.1.1: bytes=32 time<1ms TTL=64"), vec![1.0]);
    }

    #[test]
    fn a_timed_out_run_yields_no_samples() {
        let out = "Request timed out.\r\nRequest timed out.";
        assert!(parse_ping_output(out).is_empty());
    }

    #[test]
    fn garbage_output_yields_no_samples() {
        assert!(parse_ping_output("").is_empty());
        assert!(parse_ping_output("Pinging 1.1.1.1 with 32 bytes of data:").is_empty());
    }

    #[test]
    fn parses_a_single_adapter_object() {
        let json = r#"{"InterfaceAlias":"Ethernet","InterfaceDescription":"Realtek PCIe GbE","IPv4":"192.168.1.10","Gateway":"192.168.1.1"}"#;
        let a = parse_adapters_json(json);
        assert_eq!(a.len(), 1);
        assert_eq!(a[0].name, "Ethernet");
        assert_eq!(a[0].kind, "ethernet");
        assert_eq!(a[0].gateway.as_deref(), Some("192.168.1.1"));
    }

    #[test]
    fn classifies_wifi_from_the_description() {
        let json = r#"{"InterfaceAlias":"Wi-Fi","InterfaceDescription":"Intel(R) Wi-Fi 6 AX200","Gateway":"192.168.1.1"}"#;
        assert_eq!(parse_adapters_json(json)[0].kind, "wifi");
    }

    #[test]
    fn drops_a_gateway_that_is_not_a_valid_literal() {
        let json = r#"{"InterfaceAlias":"Ethernet","InterfaceDescription":"x","Gateway":"not-an-ip"}"#;
        assert_eq!(parse_adapters_json(json)[0].gateway, None);
    }

    #[test]
    fn handles_null_and_invalid_adapter_json() {
        assert!(parse_adapters_json("null").is_empty());
        assert!(parse_adapters_json("{}").is_empty());
        assert!(parse_adapters_json("garbage").is_empty());
    }
}
