// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! Graphics configuration.
//!
//! Two mechanisms, kept strictly separate because their guarantees differ:
//!
//! 1. **Frame rate / performance overlay** — edited inside Roblox's own
//!    `GlobalBasicSettings_13.xml`. This is a `<roblox>`-rooted serialized-instance
//!    document. We edit *only* the named typed child nodes, preserving everything
//!    else byte-for-byte in spirit (we re-serialise, so formatting may change, but
//!    no foreign node is added, removed or reordered by us).
//!
//! 2. **Allowlisted FastFlags** — written to a settings JSON passed to the client
//!    via `-settingsfile`. The allowlist gate in `security::allowlist` is the only
//!    entry point; this module never writes an arbitrary key.
//!
//! ## Design decisions worth knowing
//!
//! * We refuse to write when the existing document does not contain exactly one
//!   `UserGameSettings` item. Guessing at malformed input risks destroying a user
//!   file, and the honest answer is to report `unsupported`.
//! * `GraphicsQualityLevel` and `SavedQualityLevel` are **not** written. Their
//!   authority is unresolved in the ecosystem; writing the wrong one is a silent
//!   no-op. They are surfaced as "unverified" with no control.

use crate::error::{KStrapError, Result};
use crate::security::allowlist;
use quick_xml::events::Event;
use quick_xml::Reader;
use serde::{Deserialize, Serialize};
use std::path::Path;

pub const GLOBAL_SETTINGS_FILE: &str = "GlobalBasicSettings_13.xml";
pub const USER_GAME_SETTINGS_CLASS: &str = "UserGameSettings";

/// A single control surfaced to the UI.
#[derive(Debug, Clone, Serialize)]
pub struct GraphicsSetting {
    pub id: String,
    pub label: String,
    pub group: String,
    pub value_type: String,
    pub options: Vec<SettingOption>,
    pub current_value: Option<String>,
    /// `verified` | `advisory` | `unverified`
    pub confidence: String,
    pub explanation: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct SettingOption {
    pub value: String,
    pub label: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct GraphicsState {
    pub global_settings_found: bool,
    pub framerate_cap: Option<i64>,
    pub performance_stats_visible: Option<bool>,
    pub settings: Vec<GraphicsSetting>,
    pub allowlist_verified_on: String,
    pub warnings: Vec<String>,
}

/// The parsed view of the settings document we care about.
#[derive(Debug, Default, Clone, PartialEq)]
pub struct GlobalSettingsView {
    pub framerate_cap: Option<i64>,
    pub performance_stats_visible: Option<bool>,
    /// Set when the document has a `<Properties>` element for UserGameSettings,
    /// so callers can distinguish "property absent" from "document unparseable".
    pub has_properties: bool,
}

/// Parse the properties we manage out of `GlobalBasicSettings_13.xml`.
///
/// Tolerant of unknown nodes and unknown property classes: a real client file
/// contains dozens of properties we do not model, and their presence must never
/// cause a failure. What we *do* require is exactly one `UserGameSettings` item.
pub fn parse_global_settings(xml: &str) -> Result<GlobalSettingsView> {
    let mut reader = Reader::from_str(xml);
    reader.config_mut().trim_text(true);

    let mut view = GlobalSettingsView::default();
    let mut user_game_settings_depth: Option<usize> = None;
    let mut depth = 0usize;
    let mut in_properties = false;
    // Tracks the class of the currently open direct property element.
    let mut current_property: Option<String> = None;
    let mut user_item_count = 0usize;

    let mut buf = Vec::new();
    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(e)) => {
                depth += 1;
                let name = String::from_utf8_lossy(e.name().as_ref()).into_owned();

                if name == "Item" {
                    let class = attr_value(&e, "class");
                    if class.as_deref() == Some(USER_GAME_SETTINGS_CLASS) {
                        user_item_count += 1;
                        user_game_settings_depth = Some(depth);
                    }
                } else if name == "Properties" && user_game_settings_depth.is_some() {
                    in_properties = true;
                } else if in_properties {
                    current_property = Some(name);
                }
            }
            Ok(Event::Text(t)) => {
                if let Some(prop) = current_property.as_deref() {
                    let raw = t.unescape().unwrap_or_default();
                    let value = raw.trim();
                    match prop {
                        "FramerateCap" => {
                            if let Ok(v) = value.parse::<i64>() {
                                view.framerate_cap = Some(v);
                            }
                        }
                        "PerformanceStatsVisible" => {
                            view.performance_stats_visible =
                                match value.to_ascii_lowercase().as_str() {
                                    "true" => Some(true),
                                    "false" => Some(false),
                                    _ => view.performance_stats_visible,
                                };
                        }
                        _ => {}
                    }
                }
            }
            Ok(Event::End(e)) => {
                let name = String::from_utf8_lossy(e.name().as_ref()).into_owned();
                if name == "Properties" && in_properties {
                    in_properties = false;
                    view.has_properties = true;
                }
                if current_property.as_deref() == Some(name.as_str()) {
                    current_property = None;
                }
                if let Some(ugd) = user_game_settings_depth {
                    if depth == ugd && name == "Item" {
                        user_game_settings_depth = None;
                    }
                }
                depth = depth.saturating_sub(1);
            }
            Ok(Event::Eof) => break,
            Err(e) => {
                return Err(KStrapError::InvalidInput(format!(
                    "could not parse {GLOBAL_SETTINGS_FILE}: {e}"
                )))
            }
            _ => {}
        }
        buf.clear();
    }

    if user_item_count == 0 {
        return Err(KStrapError::Unsupported(format!(
            "{GLOBAL_SETTINGS_FILE} contains no '{USER_GAME_SETTINGS_CLASS}' item. KStrap will not \
             modify a file it does not recognise."
        )));
    }
    if user_item_count > 1 {
        return Err(KStrapError::Unsupported(format!(
            "{GLOBAL_SETTINGS_FILE} contains {user_item_count} '{USER_GAME_SETTINGS_CLASS}' items; \
             KStrap expects exactly one and will not guess which to edit."
        )));
    }

    Ok(view)
}

fn attr_value(e: &quick_xml::events::BytesStart<'_>, key: &str) -> Option<String> {
    for a in e.attributes().flatten() {
        if a.key.as_ref() == key.as_bytes() {
            return Some(String::from_utf8_lossy(&a.value).into_owned());
        }
    }
    None
}

/// The set of properties a caller wants changed. Absent fields are left alone.
#[derive(Debug, Default, Clone, Serialize, Deserialize)]
pub struct SettingsPatch {
    pub framerate_cap: Option<i64>,
    pub performance_stats_visible: Option<bool>,
}

impl SettingsPatch {
    pub fn is_empty(&self) -> bool {
        self.framerate_cap.is_none() && self.performance_stats_visible.is_none()
    }

}


/// Higher-level entry point used by the command layer: applies a patch to a
/// document string, resolving properties by their `name` attribute.
pub fn apply_patch(xml: &str, patch: &SettingsPatch) -> Result<String> {
    if patch.is_empty() {
        return Err(KStrapError::InvalidInput("no settings were supplied".into()));
    }
    if let Some(cap) = patch.framerate_cap {
        if !(30..=1000).contains(&cap) {
            return Err(KStrapError::InvalidInput(format!(
                "frame rate cap {cap} is outside the supported range (30-1000)"
            )));
        }
    }

    parse_global_settings(xml)?;

    let mut reader = Reader::from_str(xml);
    reader.config_mut().trim_text(false);
    let mut writer = quick_xml::Writer::new(Vec::new());

    let mut in_properties = false;
    // (type_tag, property_name) of the element we are inside.
    let mut current: Option<(String, String)> = None;

    let mut buf = Vec::new();
    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Eof) => break,
            Ok(Event::Start(e)) => {
                let tag = String::from_utf8_lossy(e.name().as_ref()).into_owned();
                if tag == "Properties" {
                    in_properties = true;
                } else if in_properties {
                    let name = attr_value(&e, "name").unwrap_or_default();
                    current = Some((tag.clone(), name));
                }
                writer.write_event(Event::Start(e))?;
            }
            Ok(Event::Text(t)) => {
                if let Some((_tag, name)) = current.clone() {
                    let replacement = match name.as_str() {
                        "FramerateCap" => patch.framerate_cap.map(|v| v.to_string()),
                        "PerformanceStatsVisible" => patch
                            .performance_stats_visible
                            .map(|v| if v { "true".to_string() } else { "false".to_string() }),
                        _ => None,
                    };
                    if let Some(r) = replacement {
                        writer.write_event(Event::Text(quick_xml::events::BytesText::new(&r)))?;
                        buf.clear();
                        continue;
                    }
                }
                writer.write_event(Event::Text(t))?;
            }
            Ok(Event::End(e)) => {
                let tag = String::from_utf8_lossy(e.name().as_ref()).into_owned();
                if tag == "Properties" {
                    in_properties = false;
                }
                if current.as_ref().map(|(t, _)| t == &tag).unwrap_or(false) {
                    current = None;
                }
                writer.write_event(Event::End(e))?;
            }
            Ok(other) => writer.write_event(other)?,
            Err(e) => {
                return Err(KStrapError::InvalidInput(format!(
                    "could not rewrite {GLOBAL_SETTINGS_FILE}: {e}"
                )))
            }
        }
        buf.clear();
    }

    String::from_utf8(writer.into_inner())
        .map_err(|e| KStrapError::Internal(format!("rewritten document is not valid UTF-8: {e}")))
}

/// Locate `GlobalBasicSettings_13.xml` for the current user.
pub fn global_settings_path() -> Result<std::path::PathBuf> {
    let base = dirs::data_local_dir()
        .ok_or_else(|| KStrapError::NotFound("could not resolve %LocalAppData%".into()))?;
    let path = base.join("Roblox").join(GLOBAL_SETTINGS_FILE);
    if !path.exists() {
        return Err(KStrapError::NotFound(format!(
            "{} was not found. Launch Roblox once so the client creates it.",
            path.display()
        )));
    }
    Ok(path)
}

/// Build the allowlist-backed setting list for the UI.
pub fn build_settings() -> Vec<GraphicsSetting> {
    allowlist::allowed_flags()
        .iter()
        .map(|(name, group, desc)| {
            let vt = allowlist::value_type(name);
            let options = match vt {
                "bool" => vec![
                    SettingOption { value: "true".into(), label: "Enabled".into() },
                    SettingOption { value: "false".into(), label: "Disabled".into() },
                ],
                "int" => int_options_for(name),
                _ => vec![],
            };
            GraphicsSetting {
                id: (*name).to_string(),
                label: pretty_flag_label(name),
                group: (*group).to_string(),
                value_type: vt.to_string(),
                options,
                current_value: None,
                confidence: "verified".to_string(),
                explanation: (*desc).to_string(),
            }
        })
        .collect()
}

fn int_options_for(flag: &str) -> Vec<SettingOption> {
    match flag {
        "FIntDebugForceMSAASamples" => vec![
            SettingOption { value: "1".into(), label: "1× (off)".into() },
            SettingOption { value: "2".into(), label: "2×".into() },
            SettingOption { value: "4".into(), label: "4×".into() },
        ],
        "DFIntTextureQualityOverride" => (0..=3)
            .map(|n| SettingOption { value: n.to_string(), label: format!("Level {n}") })
            .collect(),
        _ => vec![],
    }
}

fn pretty_flag_label(flag: &str) -> String {
    // Strip the type prefix and split camel case, so the UI shows words, not flags.
    let stripped = flag
        .trim_start_matches("DFFlag")
        .trim_start_matches("FFlag")
        .trim_start_matches("DFInt")
        .trim_start_matches("FInt");
    let mut out = String::with_capacity(stripped.len() + 8);
    for (i, c) in stripped.chars().enumerate() {
        if i > 0 && c.is_uppercase() {
            out.push(' ');
        }
        out.push(c);
    }
    out.trim().to_string()
}

/// Validate that a path looks like a settings document before touching it.
pub fn looks_like_settings_file(path: &Path) -> bool {
    path.file_name()
        .and_then(|n| n.to_str())
        .map(|n| n.eq_ignore_ascii_case(GLOBAL_SETTINGS_FILE))
        .unwrap_or(false)
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAMPLE: &str = r#"<?xml version="1.0" encoding="utf-8"?>
<roblox version="4">
  <External>null</External>
  <External>nil</External>
  <Item class="UserGameSettings" referent="RBX1">
    <Properties>
      <token name="SavedQualityLevel">10</token>
      <int name="GraphicsQualityLevel">21</int>
      <int name="FramerateCap">60</int>
      <bool name="PerformanceStatsVisible">false</bool>
      <float name="MouseSensitivity">1</float>
    </Properties>
  </Item>
</roblox>"#;

    #[test]
    fn parses_the_properties_we_manage() {
        let v = parse_global_settings(SAMPLE).expect("parses");
        assert_eq!(v.framerate_cap, Some(60));
        assert_eq!(v.performance_stats_visible, Some(false));
        assert!(v.has_properties);
    }

    #[test]
    fn ignores_unknown_properties_without_failing() {
        // The sample contains SavedQualityLevel, GraphicsQualityLevel and
        // MouseSensitivity; none may cause an error.
        assert!(parse_global_settings(SAMPLE).is_ok());
    }

    #[test]
    fn rejects_a_document_without_user_game_settings() {
        let xml = r#"<roblox><Item class="SomethingElse"><Properties/></Item></roblox>"#;
        let err = parse_global_settings(xml).expect_err("must reject");
        assert!(matches!(err, KStrapError::Unsupported(_)));
    }

    #[test]
    fn rejects_duplicate_user_game_settings_items() {
        let xml = r#"<roblox>
          <Item class="UserGameSettings"><Properties/></Item>
          <Item class="UserGameSettings"><Properties/></Item>
        </roblox>"#;
        let err = parse_global_settings(xml).expect_err("must reject");
        assert!(matches!(err, KStrapError::Unsupported(_)));
    }

    #[test]
    fn rejects_malformed_xml() {
        assert!(parse_global_settings("<roblox><unclosed>").is_err());
    }

    #[test]
    fn reports_absent_property_as_none_not_zero() {
        let xml = r#"<roblox><Item class="UserGameSettings"><Properties>
            <bool name="PerformanceStatsVisible">true</bool>
        </Properties></Item></roblox>"#;
        let v = parse_global_settings(xml).expect("parses");
        assert_eq!(v.framerate_cap, None, "absent must be None, never 0");
        assert_eq!(v.performance_stats_visible, Some(true));
    }

    #[test]
    fn apply_patch_changes_only_the_targeted_value() {
        let patch = SettingsPatch { framerate_cap: Some(144), performance_stats_visible: None };
        let out = apply_patch(SAMPLE, &patch).expect("applies");
        assert!(out.contains(">144<"), "framerate cap replaced");
        assert!(out.contains("SavedQualityLevel\">10<"), "untouched property preserved");
        assert!(out.contains("GraphicsQualityLevel\">21<"), "untouched property preserved");
        assert!(out.contains("MouseSensitivity\">1<"), "untouched property preserved");
        assert!(out.contains("PerformanceStatsVisible\">false<"), "unpatched stays");
    }

    #[test]
    fn apply_patch_result_reparses_to_the_new_value() {
        let patch = SettingsPatch { framerate_cap: Some(240), performance_stats_visible: Some(true) };
        let out = apply_patch(SAMPLE, &patch).expect("applies");
        let v = parse_global_settings(&out).expect("reparses");
        assert_eq!(v.framerate_cap, Some(240));
        assert_eq!(v.performance_stats_visible, Some(true));
    }

    #[test]
    fn apply_patch_rejects_empty_patch() {
        let err = apply_patch(SAMPLE, &SettingsPatch::default()).expect_err("must reject");
        assert!(matches!(err, KStrapError::InvalidInput(_)));
    }

    #[test]
    fn apply_patch_rejects_out_of_range_frame_cap() {
        for bad in [0, 29, 1001] {
            let patch = SettingsPatch { framerate_cap: Some(bad), performance_stats_visible: None };
            assert!(apply_patch(SAMPLE, &patch).is_err(), "{bad} should be rejected");
        }
    }

    #[test]
    fn apply_patch_accepts_boundary_values() {
        for ok in [30, 1000] {
            let patch = SettingsPatch { framerate_cap: Some(ok), performance_stats_visible: None };
            assert!(apply_patch(SAMPLE, &patch).is_ok(), "{ok} should be accepted");
        }
    }

    #[test]
    fn build_settings_covers_the_whole_allowlist() {
        let s = build_settings();
        assert_eq!(s.len(), allowlist::allowed_flags().len());
        assert!(s.iter().all(|x| x.confidence == "verified"));
    }

    #[test]
    fn pretty_labels_drop_the_type_prefix() {
        assert_eq!(pretty_flag_label("DFFlagDisableDPIScale"), "Disable DPIScale");
        assert_eq!(pretty_flag_label("FIntDebugForceMSAASamples"), "Debug Force MSAASamples");
    }

    #[test]
    fn settings_file_name_matching_is_case_insensitive() {
        assert!(looks_like_settings_file(Path::new("/x/globalbasicsettings_13.XML")));
        assert!(!looks_like_settings_file(Path::new("/x/other.xml")));
    }
}
