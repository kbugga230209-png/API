// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! The FastFlag allowlist gate.
//!
//! ## Why this module exists
//!
//! On 2025-09-29 Roblox introduced an allowlist for local client configuration:
//! only flags named in that list are recognised from `ClientAppSettings.json`.
//! Any other flag is *silently ignored*. Attempting one carries no penalty, but it
//! also does nothing — which means a launcher that writes arbitrary flags is
//! writing settings that do not work while telling the user they do.
//!
//! KStrap therefore treats the allowlist as data with a verification date, and
//! refuses to write anything it cannot classify as allowed. There is deliberately
//! **no** `force` parameter anywhere in this module.
//!
//! Source of the data below: Roblox's public announcement *"Allowlist for local
//! client configuration via Fast Flags"* (Developer Forum, 2025-09-29). The list is
//! explicitly subject to change, which is why `VERIFIED_ON` is surfaced in the UI
//! and why unknown flags fail closed to `Unknown`.

use serde::Serialize;
use std::collections::HashMap;

/// Date the allowlist data below was last checked against the primary source.
pub const VERIFIED_ON: &str = "2025-09-29";

/// Where the allowlist came from. Shown in Diagnostics so the provenance is auditable.
pub const SOURCE: &str = "devforum.roblox.com — Allowlist for local client configuration via Fast Flags";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Verdict {
    /// On the allowlist: safe to write to the client settings file.
    Allowed,
    /// Not on the allowlist: the client will ignore it. KStrap refuses to write it.
    NotAllowed,
    /// Roblox Studio is exempt from the allowlist, so Studio-scoped flags still work.
    StudioOnly,
    /// KStrap has no information. Fails closed.
    Unknown,
}

/// Flags on the September 2025 allowlist, grouped as Roblox published them.
const ALLOWED: &[(&str, &str, &str)] = &[
    // (name, group, human description)
    (
        "DFIntCSGLevelOfDetailSwitchingDistance",
        "geometry",
        "Distance at which CSG level-of-detail switching begins.",
    ),
    (
        "DFIntCSGLevelOfDetailSwitchingDistanceL12",
        "geometry",
        "CSG LOD switching distance, levels 1 to 2.",
    ),
    (
        "DFIntCSGLevelOfDetailSwitchingDistanceL23",
        "geometry",
        "CSG LOD switching distance, levels 2 to 3.",
    ),
    (
        "DFIntCSGLevelOfDetailSwitchingDistanceL34",
        "geometry",
        "CSG LOD switching distance, levels 3 to 4.",
    ),
    (
        "FFlagHandleAltEnterFullscreenManually",
        "rendering",
        "Lets the client manage the Alt+Enter fullscreen toggle itself.",
    ),
    (
        "DFFlagTextureQualityOverrideEnabled",
        "rendering",
        "Enables overriding the texture quality level.",
    ),
    (
        "DFIntTextureQualityOverride",
        "rendering",
        "Texture quality level when the override is enabled (0-3).",
    ),
    (
        "FIntDebugForceMSAASamples",
        "rendering",
        "Forces a fixed MSAA sample count (1, 2 or 4).",
    ),
    (
        "DFFlagDisableDPIScale",
        "rendering",
        "Disables Roblox's own DPI scaling.",
    ),
    (
        "FFlagDebugGraphicsPreferD3D11",
        "rendering",
        "Prefers the Direct3D 11 renderer.",
    ),
    ("FFlagDebugSkyGray", "rendering", "Renders the sky as flat grey."),
    (
        "DFFlagDebugPauseVoxelizer",
        "rendering",
        "Pauses voxelisation. Debug flag; visual effect only.",
    ),
    (
        "DFIntDebugFRMQualityLevelOverride",
        "rendering",
        "Overrides the Future rendering quality level.",
    ),
    (
        "FIntFRMMaxGrassDistance",
        "rendering",
        "Maximum distance at which grass is rendered.",
    ),
    (
        "FIntFRMMinGrassDistance",
        "rendering",
        "Minimum distance at which grass is rendered.",
    ),
    (
        "FFlagDebugGraphicsPreferVulkan",
        "rendering",
        "Prefers the Vulkan renderer where available.",
    ),
    (
        "FFlagDebugGraphicsPreferOpenGL",
        "rendering",
        "Prefers the OpenGL renderer where available.",
    ),
    (
        "FIntGrassMovementReducedMotionFactor",
        "interface",
        "Reduces grass animation for motion-sensitivity accessibility.",
    ),
];

/// Flags that are well known but NOT on the allowlist. Listing them explicitly lets
/// the UI explain *why* a familiar control is missing instead of hiding it.
const KNOWN_DISALLOWED: &[(&str, &str)] = &[
    (
        "DFIntTaskSchedulerTargetFps",
        "The classic FPS unlocker. Removed from effective use by the allowlist. Use the \
         GlobalBasicSettings FramerateCap instead.",
    ),
    (
        "FFlagTaskSchedulerLimitTargetFpsTo2402",
        "Clamped the scheduler to 2402 FPS. Not allowlisted.",
    ),
    (
        "FFlagGameBasicSettingsFramerateCap5",
        "Unlocked the in-game frame rate selector. Not allowlisted.",
    ),
    (
        "DFIntDebugFRMQualityLevel",
        "Legacy quality override; superseded by DFIntDebugFRMQualityLevelOverride.",
    ),
    (
        "FFlagDisablePostFx",
        "Disabled post-processing effects. Not on the allowlist.",
    ),
];

/// Infer a value type from the flag's prefix, which is how Roblox encodes it.
pub fn value_type(flag: &str) -> &'static str {
    if flag.starts_with("FFlag") || flag.starts_with("DFFlag") || flag.starts_with("SFFlag") {
        "bool"
    } else if flag.starts_with("FInt") || flag.starts_with("DFInt") || flag.starts_with("SFInt") {
        "int"
    } else {
        "string"
    }
}

/// Classify a flag name.
pub fn verdict(flag: &str) -> Verdict {
    if ALLOWED.iter().any(|(name, _, _)| *name == flag) {
        return Verdict::Allowed;
    }
    if KNOWN_DISALLOWED.iter().any(|(name, _)| *name == flag) {
        return Verdict::NotAllowed;
    }
    // Roblox has not published that Studio-scoped flags are subject to the list, and
    // has stated Studio is exempt. We only mark well-formed Studio prefixes.
    if flag.starts_with("SF") {
        return Verdict::StudioOnly;
    }
    Verdict::Unknown
}

/// Human explanation for a flag's verdict. Used verbatim in the UI.
pub fn note(flag: &str) -> String {
    if let Some((_, group, desc)) = ALLOWED.iter().find(|(name, _, _)| *name == flag) {
        return format!("{desc} (allowlisted, {group}).");
    }
    if let Some((_, why)) = KNOWN_DISALLOWED.iter().find(|(name, _)| *name == flag) {
        return format!("Not on the allowlist: {why}");
    }
    if flag.starts_with("SF") {
        return "Studio-scoped flag. Studio is exempt from the allowlist, so this still applies."
            .to_string();
    }
    "Not on Roblox's published allowlist. KStrap cannot verify that this flag does anything, \
     so it will not write it."
        .to_string()
}

pub fn is_allowed(flag: &str) -> bool {
    verdict(flag) == Verdict::Allowed
}

/// The complete allowlisted set, as `(name, group, description)`.
pub fn allowed_flags() -> &'static [(&'static str, &'static str, &'static str)] {
    ALLOWED
}

/// Validate a candidate write. Returns `InvalidInput` for anything not allowed.
///
/// This is the single gate used by the graphics command. It also validates the
/// value against the flag's inferred type, because a type mismatch makes the
/// client behave unpredictably rather than simply ignoring the value.
pub fn validate_write(flag: &str, value: &str) -> crate::error::Result<()> {
    use crate::error::KStrapError;

    match verdict(flag) {
        Verdict::Allowed => {}
        Verdict::NotAllowed => {
            return Err(KStrapError::InvalidInput(format!(
                "'{flag}' is not on Roblox's allowlist and would be ignored by the client. \
                 KStrap does not write settings that cannot take effect."
            )))
        }
        Verdict::StudioOnly => {
            return Err(KStrapError::Unsupported(format!(
                "'{flag}' is a Studio-scoped flag. KStrap only manages player settings."
            )))
        }
        Verdict::Unknown => {
            return Err(KStrapError::InvalidInput(format!(
                "'{flag}' is not a flag KStrap recognises. Unknown flags are refused so that a \
                 typo cannot turn into a silent no-op."
            )))
        }
    }

    match value_type(flag) {
        "bool" => {
            if !matches!(value, "true" | "false" | "True" | "False") {
                return Err(KStrapError::InvalidInput(format!(
                    "'{flag}' expects a boolean, got '{value}'."
                )));
            }
        }
        "int" => {
            if value.parse::<i64>().is_err() {
                return Err(KStrapError::InvalidInput(format!(
                    "'{flag}' expects an integer, got '{value}'."
                )));
            }
        }
        _ => {}
    }

    Ok(())
}

/// Allowlist as a lookup map, for callers that need per-flag metadata in bulk.
pub fn as_map() -> HashMap<&'static str, (&'static str, &'static str)> {
    ALLOWED
        .iter()
        .map(|(name, group, desc)| (*name, (*group, *desc)))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_announced_list_has_eighteen_entries() {
        // 4 geometry + 13 rendering + 1 interface, matching the published announcement.
        // If this fails, Roblox changed the allowlist: update ALLOWED, VERIFIED_ON and
        // docs/COMPATIBILITY.md §2.1 in the same commit.
        assert_eq!(ALLOWED.len(), 18, "allowlist size changed; update VERIFIED_ON");
        assert_eq!(ALLOWED.iter().filter(|(_, g, _)| *g == "geometry").count(), 4);
        assert_eq!(ALLOWED.iter().filter(|(_, g, _)| *g == "rendering").count(), 13);
        assert_eq!(ALLOWED.iter().filter(|(_, g, _)| *g == "interface").count(), 1);
    }

    #[test]
    fn no_flag_is_listed_twice_and_none_is_both_allowed_and_denied() {
        let mut seen = std::collections::HashSet::new();
        for (name, _, _) in ALLOWED {
            assert!(seen.insert(*name), "duplicate allowlist entry: {name}");
        }
        for (name, _) in KNOWN_DISALLOWED {
            assert!(!seen.contains(name), "{name} appears in both lists");
        }
    }

    #[test]
    fn every_allowlisted_flag_has_a_value_type_we_can_validate() {
        for (name, _, _) in ALLOWED {
            assert!(
                matches!(value_type(name), "bool" | "int"),
                "{name} has an unvalidatable type"
            );
        }
    }

    #[test]
    fn task_scheduler_fps_flag_is_known_and_not_allowed() {
        // The single most consequential flag in the entire ecosystem.
        assert_eq!(verdict("DFIntTaskSchedulerTargetFps"), Verdict::NotAllowed);
        assert!(!is_allowed("DFIntTaskSchedulerTargetFps"));
    }

    #[test]
    fn allowlisted_flags_are_allowed() {
        assert!(is_allowed("FIntDebugForceMSAASamples"));
        assert!(is_allowed("DFIntTextureQualityOverride"));
        assert!(is_allowed("DFFlagTextureQualityOverrideEnabled"));
        assert!(is_allowed("FFlagHandleAltEnterFullscreenManually"));
    }

    #[test]
    fn unknown_flags_fail_closed() {
        assert_eq!(verdict("FFlagTotallyMadeUp"), Verdict::Unknown);
        // A typo of a real flag must not slip through.
        assert_eq!(verdict("FIntDebugForceMSAASample"), Verdict::Unknown);
    }

    #[test]
    fn studio_prefixes_are_classified_as_studio_only() {
        assert_eq!(verdict("SFFlagSomething"), Verdict::StudioOnly);
    }

    #[test]
    fn value_type_is_inferred_from_prefix() {
        assert_eq!(value_type("FFlagDebugSkyGray"), "bool");
        assert_eq!(value_type("DFFlagDisableDPIScale"), "bool");
        assert_eq!(value_type("FIntDebugForceMSAASamples"), "int");
        assert_eq!(value_type("DFIntTextureQualityOverride"), "int");
        assert_eq!(value_type("FStringSomething"), "string");
    }

    #[test]
    fn validate_rejects_a_non_allowlisted_flag() {
        let err = validate_write("DFIntTaskSchedulerTargetFps", "240").expect_err("must reject");
        assert!(matches!(err, crate::error::KStrapError::InvalidInput(_)));
    }

    #[test]
    fn validate_rejects_an_unknown_flag() {
        assert!(validate_write("FFlagMadeUp", "true").is_err());
    }

    #[test]
    fn validate_rejects_studio_flags() {
        let err = validate_write("SFFlagTest", "true").expect_err("must reject");
        assert!(matches!(err, crate::error::KStrapError::Unsupported(_)));
    }

    #[test]
    fn validate_rejects_type_mismatches() {
        // A boolean flag given an integer, and an integer flag given a word.
        assert!(validate_write("DFFlagDisableDPIScale", "1").is_err());
        assert!(validate_write("FIntDebugForceMSAASamples", "four").is_err());
    }

    #[test]
    fn validate_accepts_correct_types_and_case_variants() {
        assert!(validate_write("DFFlagDisableDPIScale", "true").is_ok());
        assert!(validate_write("DFFlagDisableDPIScale", "False").is_ok());
        assert!(validate_write("FIntDebugForceMSAASamples", "4").is_ok());
        assert!(validate_write("DFIntTextureQualityOverride", "-1").is_ok());
    }

    #[test]
    fn every_disallowed_entry_has_a_reason() {
        for (name, why) in KNOWN_DISALLOWED {
            assert!(!why.is_empty(), "{name} needs an explanation");
            assert!(!note(name).is_empty());
        }
    }

    #[test]
    fn note_mentions_allowlisting_for_allowed_flags() {
        assert!(note("DFFlagDisableDPIScale").contains("allowlisted"));
    }
}
