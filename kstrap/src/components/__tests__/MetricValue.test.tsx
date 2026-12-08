import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MetricValue } from "../MetricValue";

/**
 * These tests protect the single most important UI rule in KStrap: a measurement
 * that was not taken must never render as a number.
 */
describe("MetricValue", () => {
  it("renders a measured value with its unit", () => {
    render(<MetricValue value={42.5} unit="%" precision={1} />);
    expect(screen.getByText("42.5")).toBeInTheDocument();
    expect(screen.getByText("%")).toBeInTheDocument();
  });

  it("renders 'Unavailable' — not zero — when the value is null", () => {
    render(<MetricValue value={null} />);
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(screen.queryByText("0")).not.toBeInTheDocument();
  });

  it("renders 'Unavailable' when the value is undefined", () => {
    render(<MetricValue value={undefined} />);
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
  });

  it("distinguishes a real zero from a missing measurement", () => {
    const { unmount } = render(<MetricValue value={0} />);
    expect(screen.getByText("0")).toBeInTheDocument();
    expect(screen.queryByText("Unavailable")).not.toBeInTheDocument();
    unmount();

    render(<MetricValue value={null} />);
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
  });

  it("treats NaN and Infinity as unavailable rather than printing them", () => {
    const { unmount } = render(<MetricValue value={Number.NaN} />);
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(screen.queryByText("NaN")).not.toBeInTheDocument();
    unmount();

    render(<MetricValue value={Number.POSITIVE_INFINITY} />);
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
  });

  it("exposes the reason a value is unavailable as a tooltip", () => {
    render(<MetricValue value={null} unavailableReason="Driver exposes no GPU counters" />);
    expect(screen.getByTitle("Driver exposes no GPU counters")).toBeInTheDocument();
  });

  it("supports a custom unavailable label", () => {
    render(<MetricValue value={null} unavailableLabel="Not supported" />);
    expect(screen.getByText("Not supported")).toBeInTheDocument();
  });

  it("formats large numbers with separators", () => {
    render(<MetricValue value={12345} />);
    expect(screen.getByText("12,345")).toBeInTheDocument();
  });
});
