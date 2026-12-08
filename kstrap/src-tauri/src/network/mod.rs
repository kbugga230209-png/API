// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! Network diagnostics.
//!
//! Three layers are kept distinct because they measure different things:
//!
//! | layer          | what it proves                                  |
//! |----------------|-------------------------------------------------|
//! | gateway        | your local network and router are healthy        |
//! | internet       | your WAN path works and its floor latency        |
//! | roblox_server  | **nothing** — Roblox drops ICMP; not measured    |
//!
//! The third row is the important one. Roblox datacenters discard ICMP echo and
//! expose no listening TCP port, so an external "Roblox ping" is unobtainable. KStrap
//! reports that layer as unavailable with an explanation and points at the client's
//! own overlay instead of inventing a number.

pub mod probe;
pub mod stats;

use crate::error::Result;
use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
pub struct AdapterInfo {
    pub name: String,
    pub kind: String,
    pub ipv4: Option<String>,
    pub gateway: Option<String>,
    pub link_speed_mbps: Option<u64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct LayerResult {
    pub layer: String,
    pub label: String,
    pub target: Option<String>,
    pub sample: Option<stats::PingSample>,
    pub unavailable_reason: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct DnsResult {
    pub resolver: String,
    pub name: String,
    pub resolved: bool,
    pub ms: Option<u64>,
    pub addresses: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct NetworkReport {
    pub adapters: Vec<AdapterInfo>,
    pub layers: Vec<LayerResult>,
    pub dns: Vec<DnsResult>,
    pub recommendations: Vec<String>,
    pub measured_at: String,
}

/// Endpoints used for the internet layer. Chosen because they are anycast, stable,
/// and answer ICMP — unlike Roblox's own servers.
pub const INTERNET_TARGETS: &[&str] = &["1.1.1.1", "8.8.8.8"];

/// Names resolved in the DNS check. Deliberately includes Roblox's own hosts, since
/// a DNS failure there is a genuine, actionable finding.
pub const DNS_NAMES: &[&str] = &[
    "roblox.com",
    "clientsettingscdn.roblox.com",
    "setup.rbxcdn.com",
    "www.google.com",
];

pub struct ReportBuilder {
    pub adapters: Vec<AdapterInfo>,
    pub layers: Vec<LayerResult>,
    pub dns: Vec<DnsResult>,
}

impl ReportBuilder {
    pub fn new() -> Self {
        Self { adapters: Vec::new(), layers: Vec::new(), dns: Vec::new() }
    }

    pub fn finish(self) -> NetworkReport {
        let recommendations = recommendations(&self.adapters, &self.layers, &self.dns);
        NetworkReport {
            adapters: self.adapters,
            layers: self.layers,
            dns: self.dns,
            recommendations,
            measured_at: chrono::Utc::now().to_rfc3339(),
        }
    }
}

impl Default for ReportBuilder {
    fn default() -> Self {
        Self::new()
    }
}

/// Derive advice strictly from the measurements. Every recommendation must be
/// traceable to a number that was actually observed.
pub fn recommendations(
    adapters: &[AdapterInfo],
    layers: &[LayerResult],
    dns: &[DnsResult],
) -> Vec<String> {
    let mut out = Vec::new();

    if adapters.iter().any(|a| a.kind == "wifi") && !adapters.iter().any(|a| a.kind == "ethernet") {
        out.push(
            "You are on Wi-Fi. A wired connection removes an entire source of jitter, and is the \
             single most effective change for connection stability."
                .to_string(),
        );
    }

    if let Some(gw) = layers.iter().find(|l| l.layer == "gateway") {
        if let Some(avg) = gw.sample.as_ref().and_then(|s| s.avg_ms) {
            if avg > 5.0 {
                out.push(format!(
                    "Gateway latency averages {avg:.0} ms. Anything above ~5 ms on a wired LAN points \
                     at the router or a congested local network, not at the internet."
                ));
            }
        }
        if let Some(s) = gw.sample.as_ref() {
            if s.loss_pct > 0.0 {
                out.push(format!(
                    "{}% of probes to your own gateway were lost. That is a local problem — cable, \
                     Wi-Fi interference, or the router itself.",
                    s.loss_pct.round()
                ));
            }
        }
    }

    if let Some(net) = layers.iter().find(|l| l.layer == "internet") {
        if let Some(j) = net.sample.as_ref().and_then(|s| s.jitter_ms) {
            if j > 30.0 {
                out.push(format!(
                    "Internet jitter is {j:.0} ms. Jitter, not average latency, is what causes \
                     rubber-banding in games."
                ));
            }
        }
    }

    let failed_roblox_dns = dns
        .iter()
        .any(|d| (d.name.contains("roblox") || d.name.contains("rbxcdn")) && !d.resolved);
    if failed_roblox_dns {
        out.push(
            "A Roblox hostname failed to resolve. Check your DNS settings or try a different \
             resolver before troubleshooting anything else."
                .to_string(),
        );
    }

    if out.is_empty() {
        out.push(
            "No problems were found at the layers KStrap can measure. If the game still feels \
             laggy, check the in-game figure in Roblox's own overlay (Shift+F5) — that is the only \
             place your true server latency is visible."
                .to_string(),
        );
    }

    out
}

/// Run the full diagnostic set. Blocking; call from a worker thread.
pub fn diagnose() -> Result<NetworkReport> {
    let mut b = ReportBuilder::new();
    b.adapters = probe::adapters();

    let gateway = b.adapters.iter().find_map(|a| a.gateway.clone());
    b.layers.push(match gateway.as_deref() {
        Some(gw) => {
            let samples = probe::ping_samples(gw, 5, 1000);
            LayerResult {
                layer: "gateway".into(),
                label: "Local gateway".into(),
                target: Some(gw.to_string()),
                sample: Some(stats::summarise(5, &samples)),
                unavailable_reason: None,
            }
        }
        None => LayerResult {
            layer: "gateway".into(),
            label: "Local gateway".into(),
            target: None,
            sample: None,
            unavailable_reason: Some("No default gateway was found on any active adapter.".into()),
        },
    });

    let mut internet_samples = Vec::new();
    let mut used_target = None;
    for target in INTERNET_TARGETS {
        let s = probe::ping_samples(target, 5, 1000);
        if !s.is_empty() {
            internet_samples = s;
            used_target = Some((*target).to_string());
            break;
        }
    }
    b.layers.push(LayerResult {
        layer: "internet".into(),
        label: "Internet endpoint".into(),
        target: used_target,
        sample: Some(stats::summarise(5, &internet_samples)),
        unavailable_reason: internet_samples.is_empty().then(|| {
            "No internet endpoint answered. Either ICMP is blocked on this network or there is no \
             internet connectivity."
                .to_string()
        }),
    });

    // The honest one.
    b.layers.push(LayerResult {
        layer: "roblox_server".into(),
        label: "Roblox server".into(),
        target: None,
        sample: None,
        unavailable_reason: Some(
            "Not measurable from outside the client. Roblox datacenters discard ICMP echo requests \
             and expose no listening TCP port, so any external figure would be fabricated. Open \
             Roblox and press Shift+F5 to read the true value from the client itself."
                .to_string(),
        ),
    });

    b.dns = probe::dns_checks(DNS_NAMES);

    Ok(b.finish())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::network::stats::PingSample;

    fn layer(name: &str, avg: Option<f64>, loss: f64, jitter: Option<f64>) -> LayerResult {
        LayerResult {
            layer: name.into(),
            label: name.into(),
            target: None,
            sample: Some(PingSample {
                sent: 5,
                received: 5,
                loss_pct: loss,
                min_ms: avg,
                avg_ms: avg,
                max_ms: avg,
                jitter_ms: jitter,
            }),
            unavailable_reason: None,
        }
    }

    #[test]
    fn a_clean_connection_reports_no_problems_but_points_at_the_overlay() {
        let recs = recommendations(
            &[AdapterInfo { name: "Ethernet".into(), kind: "ethernet".into(), ipv4: None, gateway: None, link_speed_mbps: None }],
            &[layer("gateway", Some(1.0), 0.0, Some(0.5)), layer("internet", Some(12.0), 0.0, Some(2.0))],
            &[DnsResult { resolver: "system".into(), name: "roblox.com".into(), resolved: true, ms: Some(10), addresses: vec![] }],
        );
        assert_eq!(recs.len(), 1);
        assert!(recs[0].contains("Shift+F5"), "must point at the only real source");
    }

    #[test]
    fn wifi_is_called_out_as_a_stability_issue() {
        let recs = recommendations(
            &[AdapterInfo { name: "Wi-Fi".into(), kind: "wifi".into(), ipv4: None, gateway: None, link_speed_mbps: None }],
            &[],
            &[],
        );
        assert!(recs.iter().any(|r| r.contains("Wi-Fi")));
    }

    #[test]
    fn ethernet_plus_wifi_does_not_warn_about_wifi() {
        let recs = recommendations(
            &[
                AdapterInfo { name: "Wi-Fi".into(), kind: "wifi".into(), ipv4: None, gateway: None, link_speed_mbps: None },
                AdapterInfo { name: "Ethernet".into(), kind: "ethernet".into(), ipv4: None, gateway: None, link_speed_mbps: None },
            ],
            &[],
            &[],
        );
        assert!(!recs.iter().any(|r| r.contains("You are on Wi-Fi")));
    }

    #[test]
    fn high_gateway_latency_is_reported_with_its_number() {
        let recs = recommendations(&[], &[layer("gateway", Some(42.0), 0.0, None)], &[]);
        assert!(recs.iter().any(|r| r.contains("42 ms")));
    }

    #[test]
    fn gateway_loss_is_reported_as_local() {
        let recs = recommendations(&[], &[layer("gateway", Some(1.0), 40.0, None)], &[]);
        assert!(recs.iter().any(|r| r.contains("local problem")));
    }

    #[test]
    fn high_jitter_is_called_out() {
        let recs = recommendations(&[], &[layer("internet", Some(20.0), 0.0, Some(75.0))], &[]);
        assert!(recs.iter().any(|r| r.contains("jitter is 75 ms")));
    }

    #[test]
    fn failed_roblox_dns_is_flagged() {
        let recs = recommendations(
            &[],
            &[],
            &[DnsResult { resolver: "system".into(), name: "clientsettingscdn.roblox.com".into(), resolved: false, ms: None, addresses: vec![] }],
        );
        assert!(recs.iter().any(|r| r.contains("failed to resolve")));
    }

    #[test]
    fn total_loss_on_internet_is_not_treated_as_a_latency_of_zero() {
        let l = LayerResult {
            layer: "internet".into(),
            label: "Internet".into(),
            target: None,
            sample: Some(stats::summarise(5, &[])),
            unavailable_reason: None,
        };
        assert_eq!(l.sample.as_ref().unwrap().avg_ms, None);
    }
}
