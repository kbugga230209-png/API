// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! Declarative optimisation profiles.
//!
//! A profile is a list of [`SafeAction`]s plus monitoring cadence. It cannot express
//! an action outside that enum, which is what makes "KStrap will never do X"
//! structurally true rather than a promise in documentation.

use super::guard::SafeAction;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ProfileKind {
    Potato,
    LowEnd,
    Balanced,
    Quality,
    Custom,
}

impl ProfileKind {
    pub fn all() -> &'static [ProfileKind] {
        &[
            ProfileKind::Potato,
            ProfileKind::LowEnd,
            ProfileKind::Balanced,
            ProfileKind::Quality,
        ]
    }

    pub fn name(self) -> &'static str {
        match self {
            ProfileKind::Potato => "Potato Mode",
            ProfileKind::LowEnd => "Low-End Mode",
            ProfileKind::Balanced => "Balanced",
            ProfileKind::Quality => "Quality",
            ProfileKind::Custom => "Custom",
        }
    }

    pub fn summary(self) -> &'static str {
        match self {
            ProfileKind::Potato => {
                "For 4 GB systems with integrated graphics. Closes idle browsers, lowers Roblox \
                 priority so the desktop stays usable, and releases KStrap's own memory."
            }
            ProfileKind::LowEnd => {
                "For older dual and quad-core machines. Lower Roblox priority and use the \
                 high-performance power plan while playing."
            }
            ProfileKind::Balanced => {
                "The default. Only releases KStrap's own memory; leaves Windows and other \
                 applications alone."
            }
            ProfileKind::Quality => {
                "For machines with headroom. Makes no changes at all — monitoring only."
            }
            ProfileKind::Custom => "A profile you compose yourself from the safe action list.",
        }
    }

    /// The actions this profile enables. Absence is meaningful: `Quality` enables
    /// nothing, and that is a deliberate statement rather than an oversight.
    pub fn actions(self) -> Vec<SafeAction> {
        match self {
            ProfileKind::Potato => vec![
                SafeAction::CloseIdleBrowser,
                SafeAction::LowerRobloxPriority,
                SafeAction::TrimSelf,
            ],
            ProfileKind::LowEnd => vec![SafeAction::LowerRobloxPriority, SafeAction::PowerPlanHighPerformance],
            ProfileKind::Balanced => vec![SafeAction::TrimSelf],
            ProfileKind::Quality => vec![],
            ProfileKind::Custom => vec![],
        }
    }

    /// Monitoring interval in milliseconds while Roblox is running.
    pub fn active_interval_ms(self) -> u64 {
        match self {
            // Slower sampling on weak machines: the sampler itself must not cost frames.
            ProfileKind::Potato => 3000,
            ProfileKind::LowEnd => 2000,
            ProfileKind::Balanced => 1000,
            ProfileKind::Quality => 1000,
            ProfileKind::Custom => 1000,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct OptimizationAction {
    pub id: String,
    pub label: String,
    pub description: String,
    pub permitted: bool,
    pub refusal_reason: Option<String>,
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct OptimizationProfile {
    pub kind: ProfileKind,
    pub name: String,
    pub summary: String,
    pub actions: Vec<OptimizationAction>,
}

pub fn build(kind: ProfileKind) -> OptimizationProfile {
    let enabled = kind.actions();
    // Every action in SafeAction is expressed as a permitted option so the UI can
    // show the full menu for Custom; `enabled` decides which are ticked.
    let all = [
        SafeAction::CloseIdleBrowser,
        SafeAction::LowerRobloxPriority,
        SafeAction::PowerPlanHighPerformance,
        SafeAction::TrimSelf,
    ];

    OptimizationProfile {
        kind,
        name: kind.name().to_string(),
        summary: kind.summary().to_string(),
        actions: all
            .into_iter()
            .map(|a| OptimizationAction {
                id: a.id().to_string(),
                label: a.label().to_string(),
                description: a.description().to_string(),
                permitted: true,
                refusal_reason: None,
                enabled: enabled.contains(&a),
            })
            .collect(),
    }
}

pub fn list() -> Vec<OptimizationProfile> {
    ProfileKind::all().iter().copied().map(build).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_profile_has_a_name_and_summary() {
        for k in ProfileKind::all() {
            assert!(!k.name().is_empty());
            assert!(!k.summary().is_empty());
        }
    }

    #[test]
    fn quality_profile_changes_nothing() {
        assert!(ProfileKind::Quality.actions().is_empty());
    }

    #[test]
    fn potato_profile_is_the_most_aggressive_but_still_bounded() {
        let a = ProfileKind::Potato.actions();
        assert!(a.contains(&SafeAction::CloseIdleBrowser));
        assert!(a.contains(&SafeAction::LowerRobloxPriority));
        // It must never contain anything outside the enum, by construction.
        assert!(a.len() <= 4);
    }

    #[test]
    fn potato_polls_least_often() {
        assert!(ProfileKind::Potato.active_interval_ms() >= ProfileKind::Balanced.active_interval_ms());
        assert!(ProfileKind::Potato.active_interval_ms() <= 5000);
    }

    #[test]
    fn build_marks_the_right_actions_enabled() {
        let p = build(ProfileKind::Balanced);
        let enabled: Vec<&str> = p
            .actions
            .iter()
            .filter(|a| a.enabled)
            .map(|a| a.id.as_str())
            .collect();
        assert_eq!(enabled, vec!["trim_self"]);
    }

    #[test]
    fn build_lists_all_four_actions_for_every_profile() {
        for k in ProfileKind::all() {
            assert_eq!(build(*k).actions.len(), 4, "{:?}", k);
        }
    }

    #[test]
    fn list_returns_four_profiles() {
        assert_eq!(list().len(), 4);
    }

    #[test]
    fn profile_kind_serialises_to_snake_case() {
        let json = serde_json::to_string(&ProfileKind::LowEnd).expect("ser");
        assert_eq!(json, "\"low_end\"");
        let back: ProfileKind = serde_json::from_str("\"potato\"").expect("de");
        assert_eq!(back, ProfileKind::Potato);
    }
}
