import { useCallback, useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon } from "./Icons";
import "./CopyButton.css";

interface CopyButtonProps {
  /** Text placed on the clipboard. */
  value: string;
  /** Visible label before the value, e.g. "Discord". */
  label?: string;
  variant?: "inline" | "chip";
}

type CopyState = "idle" | "copied" | "failed";

/**
 * Copies `value` to the clipboard with a visible, announced result.
 * Falls back to selecting the text in a read-only field when the Clipboard API is unavailable.
 */
export function CopyButton({ value, label, variant = "inline" }: CopyButtonProps) {
  const [state, setState] = useState<CopyState>("idle");
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const announce = useCallback((next: CopyState) => {
    setState(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 1800);
  }, []);

  const onCopy = useCallback(async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        announce("copied");
        return;
      }
      throw new Error("Clipboard API unavailable");
    } catch {
      const input = inputRef.current;
      if (input) {
        input.focus();
        input.select();
        const ok = document.execCommand?.("copy");
        announce(ok ? "copied" : "failed");
      } else {
        announce("failed");
      }
    }
  }, [value, announce]);

  const message =
    state === "copied" ? "Copied to clipboard" : state === "failed" ? "Copy failed — select the text and copy manually" : "";

  return (
    <span className={`copy copy--${variant}`}>
      {label ? <span className="copy__label">{label}</span> : null}
      <button
        type="button"
        className="copy__button"
        onClick={onCopy}
        aria-label={`Copy ${label ? `${label} handle ` : ""}${value} to clipboard`}
      >
        <span className="copy__value">{value}</span>
        <span className="copy__icon" aria-hidden="true">
          {state === "copied" ? <CheckIcon /> : <CopyIcon />}
        </span>
      </button>
      <input
        ref={inputRef}
        className="sr-only"
        readOnly
        value={value}
        tabIndex={-1}
        aria-hidden="true"
        onFocus={(e) => e.currentTarget.select()}
      />
      <span className="sr-only" role="status" aria-live="polite">
        {message}
      </span>
    </span>
  );
}
