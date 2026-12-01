"""Deterministic & rule-calibrated outfit recommendation engine for AiOutfit."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from typing import Dict, List, Literal, Optional, Tuple

BudgetTier = Literal["budget", "midrange", "premium"]
SeasonName = Literal["summer", "monsoon", "winter"]


@dataclass(frozen=True)
class GarmentItem:
    slot: str
    name: str
    estimated_inr: int


CATALOGUE: Dict[str, Dict[str, Dict[BudgetTier, List[Tuple[str, int]]]]] = {
    "Streetwear": {
        "top": {
            "budget": [("Heavyweight oversized graphic tee", 599), ("Acid-wash drop-shoulder tee", 649)],
            "midrange": [("280 GSM boxy knit tee", 1399), ("Loopback pullover hoodie", 1999)],
            "premium": [("420 GSM French-terry hoodie", 3999), ("Cut-and-sew graphic crew", 3499)],
        },
        "layer": {
            "budget": [("Nylon coach overshirt", 999)],
            "midrange": [("Contrast-sleeve varsity jacket", 2699)],
            "premium": [("Melton wool varsity jacket", 6499)],
        },
        "bottom": {
            "budget": [("Relaxed black ripstop cargos", 999)],
            "midrange": [("Parachute toggle cargos", 1999)],
            "premium": [("Japanese selvedge wide denim", 5299)],
        },
        "shoes": {
            "budget": [("Chunky monochrome trainers", 1299)],
            "midrange": [("Retro leather court sneakers", 3199)],
            "premium": [("Heritage leather retro runners", 8999)],
        },
        "accessory": {
            "budget": [("Brushed steel Cuban chain", 299)],
            "midrange": [("Ripstop crossbody sling + cap", 899)],
            "premium": [("925 sterling silver chain", 2499)],
        },
    },
    "Minimal": {
        "top": {
            "budget": [("Supima crew-neck tee — chalk", 549)],
            "midrange": [("Mercerized cotton knit polo", 1499)],
            "premium": [("Extra-fine Merino crew", 4499)],
        },
        "layer": {
            "budget": [("Unstructured cotton overshirt", 999)],
            "midrange": [("Matte twill Harrington jacket", 2499)],
            "premium": [("Unlined wool-cashmere chore coat", 6999)],
        },
        "bottom": {
            "budget": [("Tapered stone chinos", 999)],
            "midrange": [("Pleated tailored trousers", 2199)],
            "premium": [("Tropical wool pleated trousers", 5499)],
        },
        "shoes": {
            "budget": [("Clean white low-profile sneakers", 999)],
            "midrange": [("Full-grain minimalist sneakers", 3499)],
            "premium": [("Calfskin Margom-sole sneakers", 8999)],
        },
        "accessory": {
            "budget": [("Minimal brushed dial watch", 499)],
            "midrange": [("Sapphire-coated dress watch", 1899)],
            "premium": [("Automatic steel field watch", 6499)],
        },
    },
    "Formal": {
        "top": {
            "budget": [("Poplin spread-collar shirt", 749)],
            "midrange": [("Two-ply non-iron twill shirt", 1799)],
            "premium": [("Giza cotton French-cuff shirt", 4299)],
        },
        "layer": {
            "budget": [("Structured navy slim blazer", 2199)],
            "midrange": [("Wool-blend peak-lapel jacket", 4699)],
            "premium": [("Half-canvas Super 110s wool blazer", 11499)],
        },
        "bottom": {
            "budget": [("Flat-front charcoal dress trousers", 1099)],
            "midrange": [("Side-tab tailored wool-blend slacks", 2499)],
            "premium": [("High-twist pure wool trousers", 5999)],
        },
        "shoes": {
            "budget": [("Cap-toe black Oxford shoes", 1399)],
            "midrange": [("Burnished leather double-monk straps", 3699)],
            "premium": [("Goodyear-welted calfskin Oxfords", 10499)],
        },
        "accessory": {
            "budget": [("Grenadine-weave tie + pocket square", 399)],
            "midrange": [("Mulberry silk tie + leather dress belt", 1499)],
            "premium": [("Hand-rolled silk square + dress watch", 5999)],
        },
    },
}


def detect_indian_season(today: Optional[date] = None) -> SeasonName:
    month = (today or date.today()).month
    if 3 <= month <= 6:
        return "summer"
    if 7 <= month <= 9:
        return "monsoon"
    return "winter"


def build_outfit_recommendation(
    height_cm: int = 175,
    weight_kg: int = 70,
    style: str = "Streetwear",
    budget: BudgetTier = "midrange",
    occasion: str = "Everyday",
    season: Optional[str] = None,
    variant: int = 0,
) -> Dict[str, object]:
    effective_style = style if style in CATALOGUE else "Streetwear"
    override_reason: Optional[str] = None
    if occasion.lower() == "interview" and effective_style != "Formal":
        effective_style = "Formal"
        override_reason = "Switched to Formal for interview appropriateness."

    resolved_season: SeasonName = (
        season if season in ("summer", "monsoon", "winter") else detect_indian_season()  # type: ignore[assignment]
    )
    include_layer = resolved_season != "summer" or effective_style == "Formal"

    entry = CATALOGUE[effective_style]
    slots = ["top", *(["layer"] if include_layer else []), "bottom", "shoes", "accessory"]
    items: List[Dict[str, object]] = []
    total_inr = 0

    for idx, slot in enumerate(slots):
        options = entry[slot][budget]
        name, price = options[(variant + idx) % len(options)]
        items.append({"slot": slot, "name": name, "estimated_inr": price})
        total_inr += price

    bmi = round(weight_kg / ((height_cm / 100.0) ** 2), 1)
    fit_notes = [
        f"Calibrated for {height_cm} cm / {weight_kg} kg (BMI {bmi}).",
        "Zero trouser puddling; align shoulder seams to acromion bone.",
    ]

    return {
        "style": effective_style,
        "budget": budget,
        "occasion": occasion,
        "season": resolved_season,
        "override_reason": override_reason,
        "items": items,
        "total_inr": total_inr,
        "fit_notes": fit_notes,
    }
