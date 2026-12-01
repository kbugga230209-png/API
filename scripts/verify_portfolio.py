#!/usr/bin/env python3
"""Automated verifier for DEADSHIFT Luau contracts/presets + all 7 portfolio modernization packages."""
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

EXPECTED_WEATHER_IDS = {"Clear", "HeavyFog", "RedSandstorm", "ElectricalStorm", "AcidRain"}
EXPECTED_PHASES = {"Lobby", "Briefing", "Day", "Dusk", "Night", "Extraction", "Ended"}


def fail(msg: str) -> None:
    print(f"[FAIL] {msg}", file=sys.stderr)
    sys.exit(1)


def check_luau_sources_and_atmosphere() -> None:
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

    # Verify Rojo project JSON integrity
    rojo_cfg = json.loads((ROOT / "default.project.json").read_text(encoding="utf-8"))
    assert rojo_cfg["name"] == "DEADSHIFT"
    assert rojo_cfg["tree"]["ReplicatedStorage"]["Shared"]["$path"] == "src/shared"
    assert rojo_cfg["tree"]["ServerScriptService"]["Server"]["$path"] == "src/server"
    assert (
        rojo_cfg["tree"]["StarterPlayer"]["StarterPlayerScripts"]["Client"]["$path"]
        == "src/client"
    )

    # Verify AtmospherePresets covers every RunPhase and WeatherId in Types.luau
    atmo_text = (src_dir / "shared" / "AtmospherePresets.luau").read_text(encoding="utf-8")
    for phase in EXPECTED_PHASES:
        if f"\t{phase} = {{" not in atmo_text:
            fail(f"AtmospherePresets missing RunPhase '{phase}'")
    for weather in EXPECTED_WEATHER_IDS:
        if f"\t{weather} = {{" not in atmo_text:
            fail(f"AtmospherePresets missing WeatherId '{weather}'")

    # Ensure no server-only telemetry/secrets leak into ReplicatedStorage (src/shared)
    for shared_file in (src_dir / "shared").rglob("*.luau"):
        content = shared_file.read_text(encoding="utf-8")
        non_comment = "\n".join(
            line for line in content.splitlines() if not line.strip().startswith("--")
        )
        for forbidden in ("SquadTelemetry", "ProfileStore", "ProcessedReceipts", "ServerScriptService"):
            if forbidden in non_comment and not re.search(r"--\[\[[\s\S]*?" + forbidden, content):
                fail(f"Forbidden server identifier '{forbidden}' in {shared_file.relative_to(ROOT)}")

    print(f"[OK] Verified {len(luau_files)} strict Luau modules, Rojo tree, AtmospherePresets & shared-boundary security.")


def check_packages_portability_and_prompts() -> None:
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
        css = (files_dir / "styles.css").read_text(encoding="utf-8")
        js = (files_dir / "app.js").read_text(encoding="utf-8")

        if 'name="viewport"' not in html:
            fail(f"{pkg}/files/index.html missing responsive viewport meta tag")
        if "@media" not in css:
            fail(f"{pkg}/files/styles.css missing responsive @media rules")

        # Verify zero placeholder markers
        for name, body in (("index.html", html), ("styles.css", css), ("app.js", js)):
            if re.search(r"\b(TODO|FIXME|NotImplementedError)\b", body):
                fail(f"Placeholder marker found in {pkg}/files/{name}")

        # Verify standalone portability: index.html must only reference local relative assets (styles.css, app.js, og.jpg) or https:// CDNs
        for attr_match in re.finditer(r'(?:src|href)="([^"]+)"', html):
            ref = attr_match.group(1)
            if ref.startswith(("#", "https://", "data:")):
                continue
            if not (files_dir / ref).exists():
                fail(f"Broken relative asset reference '{ref}' in {pkg}/files/index.html")

        # Syntax-check JS via node --check
        js_file = files_dir / "app.js"
        proc = subprocess.run(
            ["node", "--check", str(js_file)],
            check=False,
            capture_output=True,
            text=True,
        )
        if proc.returncode != 0:
            fail(f"JS syntax error in {js_file.relative_to(ROOT)}:\n{proc.stderr}")

    hub_dir = ROOT / "hub"
    for req in ("index.html", "styles.css", "app.js", "og.jpg"):
        target = hub_dir / req
        if not target.exists() or target.stat().st_size == 0:
            fail(f"Missing or empty hub/{req}")

    api_pkg_files = ROOT / "modernization" / "packages" / "API" / "files"
    for rel in (
        "index.html",
        "README.md",
        "rokit.toml",
        ".github/workflows/ci.yml",
        "scripts/verify_portfolio.py",
        "src/shared/AtmospherePresets.luau",
        "src/client/Controllers/AtmosphereController.luau",
        "src/client/ClientBootstrap.client.luau",
        "hub/index.html",
        "hub/styles.css",
        "hub/app.js",
        "hub/og.jpg",
    ):
        src_p = api_pkg_files / rel
        dst_p = ROOT / rel
        if not src_p.exists() or not dst_p.exists():
            fail(f"Missing API package or root file for '{rel}'")
        if src_p.read_bytes() != dst_p.read_bytes():
            fail(f"API package file '{rel}' differs from deployed root '{rel}'")

    hub_js = hub_dir / "app.js"
    proc = subprocess.run(
        ["node", "--check", str(hub_js)],
        check=False,
        capture_output=True,
        text=True,
    )
    if proc.returncode != 0:
        fail(f"JS syntax error in hub/app.js:\n{proc.stderr}")

    print("[OK] Verified all 7 prompts, API package parity, 6 standalone web packages & JS syntax.")


def check_aioutfit_backend() -> None:
    ai_dir = ROOT / "modernization" / "packages" / "AiOutfit" / "files"
    sys.path.insert(0, str(ai_dir))
    from backend.outfit_ai import CATALOGUE, build_outfit_recommendation
    from backend.product_search import build_shopping_queries

    expected_styles = {
        "Streetwear",
        "Minimal",
        "Formal",
        "Gym",
        "Old Money",
        "Party",
        "Techwear",
        "Indo-Western",
    }
    if set(CATALOGUE.keys()) != expected_styles:
        fail(f"AiOutfit backend catalogue mismatch: {set(CATALOGUE.keys())}")

    rec = build_outfit_recommendation(
        height_cm=180,
        weight_kg=74,
        style="Streetwear",
        budget="midrange",
        occasion="Interview",
        season="winter",
    )
    if rec["style"] != "Formal":
        fail("Interview override should switch Streetwear -> Formal")
    if int(rec["total_inr"]) <= 0:
        fail("Invalid total_inr")
    links = build_shopping_queries(rec["items"], "midrange")
    if len(links) != len(rec["items"]):
        fail("Shopping query count mismatch")

    cache_json = json.loads((ai_dir / "database" / "cache.json").read_text(encoding="utf-8"))
    if "recent_queries" not in cache_json:
        fail("database/cache.json missing recent_queries key")
    print("[OK] Verified AiOutfit Python backend 8-archetype catalogue, recommendation engine & shopping links.")


def main() -> None:
    check_luau_sources_and_atmosphere()
    check_packages_portability_and_prompts()
    check_aioutfit_backend()
    print("ALL PORTFOLIO MODERNIZATION CHECKS PASSED.")


if __name__ == "__main__":
    main()
