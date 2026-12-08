// SPDX-FileCopyrightText: 2026 KStrap contributors
// SPDX-License-Identifier: MIT

//! Latency statistics.
//!
//! Pure functions over a set of round-trip samples. Kept separate from any probing
//! code so that the arithmetic can be verified exhaustively without a network.
//!
//! Jitter is computed as the mean absolute difference between consecutive samples
//! (the RFC 3550 "interarrival jitter" simplification), which is what actually
//! correlates with perceived stutter. Standard deviation would over-weight a single
//! outlier.

use serde::Serialize;

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct PingSample {
    pub sent: u32,
    pub received: u32,
    pub loss_pct: f64,
    /// `None` when every probe was lost. This is a *result*, not an error.
    pub min_ms: Option<f64>,
    pub avg_ms: Option<f64>,
    pub max_ms: Option<f64>,
    pub jitter_ms: Option<f64>,
}

/// Compute statistics from the samples that succeeded.
///
/// `sent` counts attempts; `samples` holds only successful round-trip times.
pub fn summarise(sent: u32, samples: &[f64]) -> PingSample {
    let received = samples.len() as u32;
    let loss_pct = if sent == 0 {
        0.0
    } else {
        ((sent.saturating_sub(received)) as f64 / sent as f64) * 100.0
    };

    if samples.is_empty() {
        return PingSample {
            sent,
            received: 0,
            loss_pct,
            min_ms: None,
            avg_ms: None,
            max_ms: None,
            jitter_ms: None,
        };
    }

    let min = samples.iter().copied().fold(f64::INFINITY, f64::min);
    let max = samples.iter().copied().fold(f64::NEG_INFINITY, f64::max);
    let avg = samples.iter().sum::<f64>() / samples.len() as f64;

    let jitter = if samples.len() < 2 {
        // A single sample cannot describe variation. Reporting 0.0 would imply a
        // perfectly stable link, which has not been measured.
        None
    } else {
        let diffs: Vec<f64> = samples.windows(2).map(|w| (w[1] - w[0]).abs()).collect();
        Some(diffs.iter().sum::<f64>() / diffs.len() as f64)
    };

    PingSample {
        sent,
        received,
        loss_pct,
        min_ms: Some(round2(min)),
        avg_ms: Some(round2(avg)),
        max_ms: Some(round2(max)),
        jitter_ms: jitter.map(round2),
    }
}

fn round2(v: f64) -> f64 {
    (v * 100.0).round() / 100.0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn total_loss_reports_none_not_zero() {
        let s = summarise(5, &[]);
        assert_eq!(s.sent, 5);
        assert_eq!(s.received, 0);
        assert_eq!(s.loss_pct, 100.0);
        assert_eq!(s.min_ms, None, "an unmeasured latency must be None, never 0");
        assert_eq!(s.avg_ms, None);
        assert_eq!(s.jitter_ms, None);
    }

    #[test]
    fn partial_loss_is_reported_as_a_percentage() {
        let s = summarise(10, &[20.0, 22.0, 21.0, 23.0, 20.0]);
        assert_eq!(s.received, 5);
        assert_eq!(s.loss_pct, 50.0);
    }

    #[test]
    fn computes_min_avg_max() {
        let s = summarise(4, &[10.0, 20.0, 30.0, 40.0]);
        assert_eq!(s.min_ms, Some(10.0));
        assert_eq!(s.avg_ms, Some(25.0));
        assert_eq!(s.max_ms, Some(40.0));
    }

    #[test]
    fn perfect_lossless_run() {
        let s = summarise(3, &[15.0, 15.0, 15.0]);
        assert_eq!(s.loss_pct, 0.0);
        assert_eq!(s.avg_ms, Some(15.0));
        assert_eq!(s.jitter_ms, Some(0.0), "identical samples mean zero jitter");
    }

    #[test]
    fn jitter_is_mean_absolute_consecutive_difference() {
        // |20-10|=10, |40-20|=20, |40-40|=0  -> mean 10
        let s = summarise(4, &[10.0, 20.0, 40.0, 40.0]);
        assert_eq!(s.jitter_ms, Some(10.0));
    }

    #[test]
    fn single_sample_has_no_jitter_figure() {
        let s = summarise(1, &[18.0]);
        assert_eq!(s.avg_ms, Some(18.0));
        assert_eq!(s.jitter_ms, None, "variation cannot be measured from one sample");
    }

    #[test]
    fn zero_attempts_does_not_divide_by_zero() {
        let s = summarise(0, &[]);
        assert_eq!(s.loss_pct, 0.0);
        assert_eq!(s.avg_ms, None);
    }

    #[test]
    fn values_are_rounded_to_two_decimals() {
        let s = summarise(3, &[10.123456, 20.987654, 15.5]);
        let avg = s.avg_ms.expect("avg");
        assert_eq!(avg, (avg * 100.0).round() / 100.0);
    }

    #[test]
    fn more_received_than_sent_does_not_underflow() {
        // Defensive: saturating_sub is used, so this cannot panic.
        let s = summarise(1, &[10.0, 20.0]);
        assert_eq!(s.loss_pct, 0.0);
    }
}
