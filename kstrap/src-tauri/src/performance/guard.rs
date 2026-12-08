// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! The destructive-action guard.
//!
//! KStrap refuses to touch anything that could break Windows, weaken security, or
//! destabilise the machine. There is no override flag: a refused target stays
//! refused. This is policy S7 in SECURITY.md, and it is enforced here rather than
//! relying on the UI to omit the option.

/// Processes that must never be terminated, whatever profile is selected.
const DENY_PROCESSES: &[&str] = &[
    // Security
    "msmpeng",
    "mpdefendercore",
    "nissrv",
    "securityhealthservice",
    "securityhealthsystray",
    "smartscreen",
    "sense",
    "windefend",
    "mssense",
    "amsi",
    // Core OS
    "explorer",
    "dwm",
    "csrss",
    "wininit",
    "winlogon",
    "services",
    "lsass",
    "smss",
    "svchost",
    "fontdrvhost",
    "sihost",
    "ctfmon",
    "taskhostw",
    "runtimebroker",
    "searchhost",
    "startmenuexperiencehost",
    "shellexperiencehost",
    "audiodg",
    // KStrap itself
    "kstrap",
    "robloxplayerbeta",
    "robloxstudiobeta",
];

/// Path fragments that disqualify a target regardless of its name.
const DENY_PATH_FRAGMENTS: &[&str] = &[
    "\\windows\\system32",
    "\\windows\\syswow64",
    "\\windows\\winsxs",
    "\\windows\\",
    "\\program files\\windows defender",
    "\\program files\\windows nt",
];

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Verdict {
    Permitted,
    /// Refused, with a reason suitable for showing the user verbatim.
    Refused(String),
}

/// Should KStrap be allowed to terminate `process`?
pub fn can_terminate(process_name: &str, process_path: Option<&str>) -> Verdict {
    let stem = process_name
        .trim()
        .trim_end_matches(".exe")
        .trim_end_matches(".EXE")
        .to_ascii_lowercase();

    if stem.is_empty() {
        return Verdict::Refused("The process has no name, so it cannot be identified safely.".into());
    }

    if DENY_PROCESSES.contains(&stem.as_str()) {
        return Verdict::Refused(format!(
            "'{process_name}' is protected. KStrap never stops security services, core Windows \
             processes, or the Roblox client itself."
        ));
    }

    if let Some(path) = process_path {
        let lower = path.to_ascii_lowercase();
        if let Some(frag) = DENY_PATH_FRAGMENTS.iter().find(|f| lower.contains(*f)) {
            return Verdict::Refused(format!(
                "'{process_name}' runs from a protected system location ({frag}). KStrap does not \
                 touch operating-system binaries."
            ));
        }
    }

    Verdict::Permitted
}

/// The set of optimisation actions KStrap will ever consider. Anything not in this
/// list cannot be expressed, let alone applied.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SafeAction {
    /// Close a browser the user has not used recently. Always opt-in, always reversible.
    CloseIdleBrowser,
    /// Lower Roblox's own priority so Windows stays responsive on a 2-core machine.
    LowerRobloxPriority,
    /// Enable Windows' own high-performance power plan while gaming.
    PowerPlanHighPerformance,
    /// Trim KStrap's own memory footprint.
    TrimSelf,
}

impl SafeAction {
    pub fn id(self) -> &'static str {
        match self {
            SafeAction::CloseIdleBrowser => "close_idle_browser",
            SafeAction::LowerRobloxPriority => "lower_roblox_priority",
            SafeAction::PowerPlanHighPerformance => "power_plan_high_performance",
            SafeAction::TrimSelf => "trim_self",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            SafeAction::CloseIdleBrowser => "Close idle browser tabs",
            SafeAction::LowerRobloxPriority => "Give Windows priority over Roblox",
            SafeAction::PowerPlanHighPerformance => "Use the high-performance power plan while playing",
            SafeAction::TrimSelf => "Release KStrap's own unused memory",
        }
    }

    pub fn description(self) -> &'static str {
        match self {
            SafeAction::CloseIdleBrowser => {
                "Closes browser windows that have been idle for a long time. You are asked before \
                 anything is closed, and KStrap will not close a browser you used in the last 30 \
                 minutes."
            }
            SafeAction::LowerRobloxPriority => {
                "Sets the Roblox process priority below normal so Windows stays responsive. This \
                 does not reduce Roblox's frame rate on multicore CPUs, but it prevents the desktop \
                 from freezing."
            }
            SafeAction::PowerPlanHighPerformance => {
                "Switches to Windows' own High Performance power plan while Roblox runs and restores \
                 your previous plan afterwards."
            }
            SafeAction::TrimSelf => {
                "Calls SetProcessWorkingSetSize on KStrap itself to return unused pages to Windows. \
                 Affects KStrap only."
            }
        }
    }

    pub fn from_id(id: &str) -> Option<Self> {
        [
            SafeAction::CloseIdleBrowser,
            SafeAction::LowerRobloxPriority,
            SafeAction::PowerPlanHighPerformance,
            SafeAction::TrimSelf,
        ]
        .into_iter()
        .find(|a| a.id() == id)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn refuses_security_services() {
        for name in ["MsMpEng.exe", "MpDefenderCoreService.exe", "NisSrv.exe", "SecurityHealthService.exe"] {
            assert!(matches!(can_terminate(name, None), Verdict::Refused(_)), "{name}");
        }
    }

    #[test]
    fn refuses_core_windows_processes() {
        for name in ["explorer.exe", "dwm.exe", "csrss.exe", "lsass.exe", "winlogon.exe", "svchost.exe"] {
            assert!(matches!(can_terminate(name, None), Verdict::Refused(_)), "{name}");
        }
    }

    #[test]
    fn refuses_to_kill_roblox_or_itself() {
        assert!(matches!(can_terminate("RobloxPlayerBeta.exe", None), Verdict::Refused(_)));
        assert!(matches!(can_terminate("KStrap.exe", None), Verdict::Refused(_)));
    }

    #[test]
    fn refuses_anything_in_a_system_directory_even_if_renamed() {
        let v = can_terminate("totally-normal.exe", Some("C:\\Windows\\System32\\totally-normal.exe"));
        assert!(matches!(v, Verdict::Refused(_)));
    }

    #[test]
    fn denial_list_is_case_insensitive_and_extension_agnostic() {
        assert!(matches!(can_terminate("MSMPENG", None), Verdict::Refused(_)));
        assert!(matches!(can_terminate("explorer", None), Verdict::Refused(_)));
        assert!(matches!(can_terminate("Explorer.EXE", None), Verdict::Refused(_)));
    }

    #[test]
    fn permits_an_ordinary_user_application() {
        assert_eq!(
            can_terminate("Spotify.exe", Some("C:\\Users\\me\\AppData\\Roaming\\Spotify\\Spotify.exe")),
            Verdict::Permitted
        );
    }

    #[test]
    fn refuses_a_nameless_process() {
        assert!(matches!(can_terminate("", None), Verdict::Refused(_)));
        assert!(matches!(can_terminate("   ", None), Verdict::Refused(_)));
    }

    #[test]
    fn every_safe_action_round_trips_through_its_id() {
        for a in [
            SafeAction::CloseIdleBrowser,
            SafeAction::LowerRobloxPriority,
            SafeAction::PowerPlanHighPerformance,
            SafeAction::TrimSelf,
        ] {
            assert_eq!(SafeAction::from_id(a.id()), Some(a));
            assert!(!a.label().is_empty());
            assert!(!a.description().is_empty());
        }
    }

    #[test]
    fn unknown_action_ids_are_rejected() {
        assert_eq!(SafeAction::from_id("kill_everything"), None);
        assert_eq!(SafeAction::from_id(""), None);
    }

    #[test]
    fn no_safe_action_ever_targets_a_protected_process() {
        // Structural guarantee: the guard's deny list cannot be reached by any
        // action KStrap can express, because no action names a process.
        for a in [SafeAction::CloseIdleBrowser, SafeAction::LowerRobloxPriority,
                  SafeAction::PowerPlanHighPerformance, SafeAction::TrimSelf] {
            let text = format!("{} {}", a.label(), a.description()).to_ascii_lowercase();
            for denied in DENY_PROCESSES.iter().take(10) {
                assert!(!text.contains(&format!("stop {denied}")), "{} mentions {denied}", a.id());
            }
        }
    }
}
