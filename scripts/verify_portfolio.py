#!/usr/bin/env python3
"""Automated verifier for DEADSHIFT Luau security/strictness + all 7 portfolio modernization packages."""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REPOS = [
    "API",
    "Heavenly-",
    "maxxing",
    "AiOutfit",
    "LegaGMe",
    "Heaven",
    "Heavenly-site",
]

WEB_PACKAGES = ["Heavenly-", "maxxing", "AiOutfit", "LegaGMe", "Heaven", "Heavenly-site"]


def fail(msg: str) -> None:
    print(f"[FAIL] {msg}", file=sys.stderr)
    sys.exit(1)


def check_luau_sources() -> None:
    src_dir = ROOT / "src"
    luau_files = sorted(src_dir.rglob("*.luau"))
    if not luau_files:
        fail("No Luau files found under src/")

    for lf in luau_files:
        text = lf.read_text(encoding="utf-8")
        if not text.startswith("--!strict"):
            fail(f"{lf.relative_to(ROOT)} must start with --!strict")
        if "\r\n" in text:
            fail(f"{lf.relative_to(ROOT)} contains CRLF line endings")

    # Ensure no server-only telemetry/secrets leak into ReplicatedStorage (src/shared)
    for shared_file in (src_dir / "shared").rglob("*.luau"):
        content = shared_file.read_text(encoding="utf-8")
        for forbidden in ("SquadTelemetry", "ProfileStore", "ProcessedReceipts", "ServerScriptService"):
            if forbidden in content and f"private {forbidden}" not in content:
                # Allow doc comments mentioning architecture guardrails, forbid actual type/code references
                non_comment = "\n".join(
                    line for line in content.splitlines() if not line.strip().startswith("--")
                )
                if forbidden in non_comment and not re.search(r"--\[\[[\s\S]*?" + forbidden, content):
                    fail(f"Forbidden server identifier '{forbidden}' in {shared_file.relative_to(ROOT)}")

    print(f"[OK] Verified {len(luau_files)} strict Luau modules & shared-boundary security.")


def check_packages_and_prompts() -> None:
    tracker = ROOT / "modernization" / "PORTFOLIO_TRACKER.md"
    if not tracker.exists():
        fail("Missing modernization/PORTFOLIO_TRACKER.md")
    tracker_text = tracker.read_text(encoding="utf-8")
    for repo in REPOS:
        if repo not in tracker_text:
            fail(f"Repository '{repo}' missing from PORTFOLIO_TRACKER.md")
        prompt_path = ROOT / "modernization" / "packages" / repo / "PROMPT.md"
        if not prompt_path.exists() or prompt_path.stat().st_size < 300:
            fail(f"Missing or incomplete PROMPT.md for {repo}")

    for pkg in WEB_PACKAGES:
        files_dir = ROOT / "modernization" / "packages" / pkg / "files"
        for req in ("index.html", "styles.css", "app.js", "README.md", "og.jpg"):
            target = files_dir / req
            if not target.exists() or target.stat().st_size == 0:
                fail(f"Missing or empty {req} in modernization/packages/{pkg}/files/")

        html = (files_dir / "index.html").read_text(encoding="utf-8")
        if 'name="viewport"' not in html:
            fail(f"{pkg}/files/index.html missing responsive viewport meta tag")

        # Syntax-check JS via node --check
        js_file = files_dir / "app.js"
        proc = subprocess.run(["node", "--check", str(js_file)], capture_output=True, text=True)
        if proc.returncode != 0:
            fail(f"JS syntax error in {js_file.relative_to(ROOT)}:\n{proc.stderr}")

    # Check hub JS as well
    hub_js = ROOT / "hub" / "app.js"
    proc = subprocess.run(["node", "--check", str(hub_js)], capture_output=True, text=True)
    if proc.returncode != 0:
        fail(f"JS syntax error in hub/app.js:\n{proc.stderr}")

    print(f"[OK] Verified all 7 prompts, 6 full web packages, and hub JS syntax via node --check.")


def check_aioutfit_backend() -> None:
    ai_dir = ROOT / "modernization" / "packages" / "AiOutfit" / "files"
    sys.path.insert(0, str(ai_dir))
    from backend.outfit_ai import build_outfit_recommendation  # type: ignore
    from backend.product_search import build_shopping_queries  # type: ignore

    rec = build_outfit_recommendation(
        height_cm=180,
        weight_kg=74,
        style="Streetwear",
        budget="midrange",
        occasion="Interview",
        season="winter",
    )
    assert rec["style"] == "Formal", "Interview override should switch Streetwear -> Formal"
    assert int(rec["total_inr"]) > 0
    links = build_shopping_queries(rec["items"], "midrange")
    assert len(links) == len(rec["items"])

    cache_json = json.loads((ai_dir / "database" / "cache.json").read_text(encoding="utf-8"))
    assert "recent_queries" in cache_json
    print("[OK] Verified AiOutfit Python backend recommendation engine & shopping query builder.")


def main() -> None:
    check_luau_sources()
    check_packages_and_prompts()
    check_aioutfit_backend()
    print("ALL PORTFOLIO MODERNIZATION CHECKS PASSED.")


if __name__ == "__main__":
    main()
