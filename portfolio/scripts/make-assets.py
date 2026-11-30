#!/usr/bin/env python3
"""
Generates the static brand assets: og.png (1200×630), favicon.svg, favicon-32.png and apple-touch-icon.png.

Typography is rendered with the same typefaces the site self-hosts (Archivo and JetBrains Mono).
The variable fonts are fetched from the google/fonts repository, pinned to static instances with
fontTools, and rasterised with ImageMagick — so the card matches the hero without a browser.

Requirements: python3 with `pip install fonttools`, ImageMagick 6+ (`convert`), and the `gh` CLI.
Run from the portfolio directory:  python3 scripts/make-assets.py
The outputs are committed; you only need this script if you change the wording or palette.
"""
from __future__ import annotations

import shutil
import subprocess
import tempfile
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"

BG = "#101311"
BG_2 = "#181D19"
ACCENT = "#B8D8BA"
TEXT = "#F0F0E9"
TEXT_2 = "#9BA49A"
BORDER = "#303831"

FONT_SOURCES = {
    "Archivo": "ofl/archivo/Archivo%5Bwdth%2Cwght%5D.ttf",
    "JetBrainsMono": "ofl/jetbrainsmono/JetBrainsMono%5Bwght%5D.ttf",
}


def fetch_fonts(work: Path) -> dict[str, Path]:
    paths = {}
    for family, repo_path in FONT_SOURCES.items():
        target = work / f"{family}.ttf"
        raw = subprocess.run(
            ["gh", "api", f"repos/google/fonts/contents/{repo_path}", "-H", "Accept: application/vnd.github.raw+json"],
            check=True,
            stdout=subprocess.PIPE,
        ).stdout
        target.write_bytes(raw)
        paths[family] = target
    return paths


def instance(src: Path, location: dict[str, float], out: Path) -> Path:
    font = TTFont(src)
    instancer.instantiateVariableFont(font, location, inplace=True)
    font.save(out)
    return out


def glyph_path(font_path: Path, char: str, box: int, fit: float) -> str:
    """SVG path for `char`, scaled to occupy `fit` units of a `box`-unit square (y flipped)."""
    font = TTFont(font_path)
    glyph_set = font.getGlyphSet()
    name = font.getBestCmap()[ord(char)]
    glyph = glyph_set[name]
    x_min, y_min = glyph.width * 0, 0  # placeholder to keep types simple
    bounds = glyph.lsb, glyph.tsb  # not used; bounds come from the pen below
    pen_probe = _BoundsPen(glyph_set)
    glyph.draw(pen_probe)
    x_min, y_min, x_max, y_max = pen_probe.bounds
    w, h = x_max - x_min, y_max - y_min
    scale = fit / max(w, h)
    dx = (box - w * scale) / 2 - x_min * scale
    dy = (box - h * scale) / 2 + y_min * scale
    pen = SVGPathPen(glyph_set, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
    glyph.draw(TransformPen(pen, (scale, 0, 0, -scale, dx, box - dy)))
    return pen.getCommands()


class _BoundsPen:
    def __init__(self, glyph_set):
        self.glyph_set = glyph_set
        self.bounds = [1e9, 1e9, -1e9, -1e9]

    def moveTo(self, p):
        self._pt(p)

    def lineTo(self, p):
        self._pt(p)

    def curveTo(self, *pts):
        for p in pts:
            self._pt(p)

    def qCurveTo(self, *pts):
        for p in pts:
            if p is not None:
                self._pt(p)

    def closePath(self):
        pass

    def endPath(self):
        pass

    def addComponent(self, baseName, transformation):
        from fontTools.pens.transformPen import TransformPen

        self.glyph_set[baseName].draw(TransformPen(None, transformation, self))  # type: ignore[arg-type]

    def _pt(self, p):
        x, y = p
        self.bounds[0] = min(self.bounds[0], x)
        self.bounds[1] = min(self.bounds[1], y)
        self.bounds[2] = max(self.bounds[2], x)
        self.bounds[3] = max(self.bounds[3], y)


def run(*args: str) -> None:
    subprocess.run(["convert", *args], check=True)


def main() -> None:
    if shutil.which("convert") is None:
        raise SystemExit("ImageMagick (`convert`) is required to render the Open Graph card.")
    PUBLIC.mkdir(exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        sources = fetch_fonts(work)
        display_cond = instance(sources["Archivo"], {"wght": 600, "wdth": 80}, work / "Archivo-Cond.ttf")
        display = instance(sources["Archivo"], {"wght": 500, "wdth": 100}, work / "Archivo-Med.ttf")
        mono = instance(sources["JetBrainsMono"], {"wght": 500}, work / "Mono-Med.ttf")

        # --- Open Graph card --------------------------------------------------
        run(
            "-size", "1200x630", f"xc:{BG}",
            # brand mark + label
            "-fill", ACCENT, "-draw", "rectangle 80,92 98,110",
            "-font", str(mono), "-pointsize", "20", "-kerning", "3", "-fill", TEXT_2, "-gravity", "NorthWest",
            "-annotate", "+118+90", "PORTFOLIO — 2026",
            # name
            "-font", str(display_cond), "-pointsize", "300", "-kerning", "-10", "-fill", TEXT,
            "-annotate", "+70+150", "Kush",
            # headline
            "-font", str(display), "-pointsize", "56", "-kerning", "-1",
            "-annotate", "+80+450", "Designing game systems",
            "-fill", ACCENT, "-annotate", "+80+520", "from the protocol up.",
            # footer rule + meta
            "-fill", BORDER, "-draw", "rectangle 80,572 1120,573",
            "-font", str(mono), "-pointsize", "18", "-kerning", "2.5", "-fill", TEXT_2, "-gravity", "NorthWest",
            "-annotate", "+80+598", "LUAU · JAVASCRIPT · TYPESCRIPT",
            "-gravity", "NorthEast", "-annotate", "+80+598", "GITHUB.COM/KBUGGA230209-PNG",
            "-strip", "-define", "png:compression-level=9",
            str(PUBLIC / "og.png"),
        )

        # --- Favicons ---------------------------------------------------------
        k_path = glyph_path(display_cond, "K", box=256, fit=178)
        (PUBLIC / "favicon.svg").write_text(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">'
            f'<rect width="256" height="256" fill="{BG_2}"/>'
            f'<path d="{k_path}" fill="{ACCENT}"/></svg>\n',
            encoding="utf-8",
        )
        base = ["-size", "256x256", f"xc:{BG_2}", "-fill", ACCENT, "-draw", f"path '{k_path}'"]
        run(*base, "-resize", "32x32", "-strip", str(PUBLIC / "favicon-32.png"))
        run(*base, "-resize", "180x180", "-strip", str(PUBLIC / "apple-touch-icon.png"))
        run(*base, "-resize", "512x512", "-strip", str(PUBLIC / "icon-512.png"))

    for name in ("og.png", "favicon.svg", "favicon-32.png", "apple-touch-icon.png", "icon-512.png"):
        print(f"wrote public/{name} ({(PUBLIC / name).stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
