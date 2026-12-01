"""Deterministic & rule-calibrated outfit recommendation engine for AiOutfit."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from typing import Literal, TypedDict

BudgetTier = Literal["budget", "midrange", "premium"]
SeasonName = Literal["summer", "monsoon", "winter"]


class GarmentDict(TypedDict):
    slot: str
    name: str
    estimated_inr: int


class OutfitResult(TypedDict):
    style: str
    budget: BudgetTier
    occasion: str
    season: SeasonName
    override_reason: str | None
    items: list[GarmentDict]
    total_inr: int
    fit_notes: list[str]


@dataclass(frozen=True)
class GarmentItem:
    slot: str
    name: str
    estimated_inr: int


CATALOGUE: dict[str, dict[str, dict[BudgetTier, list[tuple[str, int]]]]] = {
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
    "Gym": {
        "top": {
            "budget": [("Mesh-panel dry-fit tee", 449)],
            "midrange": [("Seamless engineered knit tee", 1099)],
            "premium": [("Silver-ion anti-odor compression tee", 2499)],
        },
        "layer": {
            "budget": [("Lightweight windbreaker", 799)],
            "midrange": [("Scuba-knit gym hoodie", 1899)],
            "premium": [("Articulated thermal track jacket", 3999)],
        },
        "bottom": {
            "budget": [("5-inch quick-dry training shorts", 499)],
            "midrange": [("2-in-1 liner shorts with phone pocket", 1299)],
            "premium": [("Laser-perforated squat shorts", 2799)],
        },
        "shoes": {
            "budget": [("Flat-sole canvas lifters", 799)],
            "midrange": [("Dual-density cross-trainers", 2999)],
            "premium": [("Stabilized heel metcon / lifting shoes", 7999)],
        },
        "accessory": {
            "budget": [("Cotton wrist wraps + shaker", 299)],
            "midrange": [("Matte duffle bag + lifting straps", 1199)],
            "premium": [("Ballistic nylon gym pack", 2999)],
        },
    },
    "Old Money": {
        "top": {
            "budget": [("Johnny-collar knit polo — cream", 699)],
            "midrange": [("Cable-knit polo shirt", 1699)],
            "premium": [("Pure Belgian linen shirt", 4499)],
        },
        "layer": {
            "budget": [("Cotton cricket sweater", 999)],
            "midrange": [("Navy hopsack blazer", 3699)],
            "premium": [("Cashmere-merino V-neck + jacket", 8499)],
        },
        "bottom": {
            "budget": [("Ecru straight chinos", 999)],
            "midrange": [("High-waisted pleated linen trousers", 2299)],
            "premium": [("Gurkha-waist cream tailored trousers", 5499)],
        },
        "shoes": {
            "budget": [("Cognac tassel-look loafers", 1199)],
            "midrange": [("Snuff suede penny loafers", 3299)],
            "premium": [("Hand-sewn Italian suede Belgian loafers", 8999)],
        },
        "accessory": {
            "budget": [("Tortoiseshell sunglasses + braided belt", 499)],
            "midrange": [("Tank-case leather strap watch", 1999)],
            "premium": [("Acetate polarized frames + calfskin watch", 5499)],
        },
    },
    "Party": {
        "top": {
            "budget": [("Satin-touch Cuban collar shirt", 699)],
            "midrange": [("Viscose drape camp-collar shirt", 1599)],
            "premium": [("Silk-blend shadow-stripe shirt", 4199)],
        },
        "layer": {
            "budget": [("Faux-leather biker jacket", 1499)],
            "midrange": [("Cropped suede-finish trucker jacket", 3299)],
            "premium": [("Full-grain lambskin moto blazer", 8999)],
        },
        "bottom": {
            "budget": [("Jet-black slim-straight jeans", 999)],
            "midrange": [("Flared-hem tailored black trousers", 2199)],
            "premium": [("Wool-mohair evening trousers", 5299)],
        },
        "shoes": {
            "budget": [("Sleek black Chelsea boots", 1399)],
            "midrange": [("Stacked-heel leather Chelsea boots", 3599)],
            "premium": [("Goodyear-welted Jodhpur boots", 9499)],
        },
        "accessory": {
            "budget": [("Subtle pendant chain + signet ring", 349)],
            "midrange": [("Eau de Parfum + brushed metal cuff", 1499)],
            "premium": [("Niche evening EDP + sterling signet", 4999)],
        },
    },
    "Techwear": {
        "top": {
            "budget": [("Mock-neck breathable base layer", 599)],
            "midrange": [("Articulated seam moisture-wicking crew", 1499)],
            "premium": [("Merino-nylon technical base top", 3499)],
        },
        "layer": {
            "budget": [("Water-repellent hooded shell", 1399)],
            "midrange": [("3-pocket DWR tactical hardshell", 3299)],
            "premium": [("3-layer seam-sealed storm shell", 7999)],
        },
        "bottom": {
            "budget": [("Tapered multi-pocket cargos", 1099)],
            "midrange": [("DWR stretch articulated cargos", 2399)],
            "premium": [("Water-resistant technical cargos", 5499)],
        },
        "shoes": {
            "budget": [("Trail-grip lugged black sneakers", 1299)],
            "midrange": [("Quick-lace waterproof trail runners", 3499)],
            "premium": [("GORE-TEX technical trail sneakers", 9999)],
        },
        "accessory": {
            "budget": [("Fidlock-style webbing belt", 349)],
            "midrange": [("Modular waterproof sling bag", 1499)],
            "premium": [("X-Pac weatherproof messenger sling", 4299)],
        },
    },
    "Indo-Western": {
        "top": {
            "budget": [("Cotton-slub short kurta — ivory", 699)],
            "midrange": [("Chanderi-blend asymmetric kurta", 1799)],
            "premium": [("Handloom Tussar-silk kurta", 4299)],
        },
        "layer": {
            "budget": [("Textured Nehru / Bandi vest", 1199)],
            "midrange": [("Embroidered Bandhgala / Bundi jacket", 2999)],
            "premium": [("Raw-silk tailored Bandhgala jacket", 7999)],
        },
        "bottom": {
            "budget": [("Tailored ankle-length black cigarette pants", 899)],
            "midrange": [("Pleated tapered Aligarhi trousers", 1899)],
            "premium": [("Bespoke wool-silk jodhpuri trousers", 4499)],
        },
        "shoes": {
            "budget": [("Tan handcrafted-look Peshawari loafers", 999)],
            "midrange": [("Leather horsebit mule loafers", 2899)],
            "premium": [("Hand-stitched leather Jodhpuri loafers", 6999)],
        },
        "accessory": {
            "budget": [("Silk pocket square + lapel pin", 299)],
            "midrange": [("Antique brass brooch + dress watch", 1599)],
            "premium": [("Heritage kalgi pin + automatic watch", 5499)],
        },
    },
}


def detect_indian_season(today: date | None = None) -> SeasonName:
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
    season: str | None = None,
    variant: int = 0,
) -> OutfitResult:
    effective_style = style if style in CATALOGUE else "Streetwear"
    override_reason: str | None = None
    occ_lower = occasion.lower()
    if occ_lower == "interview" and effective_style not in ("Formal", "Minimal", "Old Money"):
        effective_style = "Formal"
        override_reason = "Switched to Formal for interview appropriateness."
    elif occ_lower == "gym" and effective_style != "Gym":
        effective_style = "Gym"
        override_reason = "Switched to Performance Gym gear for safe workout mobility."
    elif occ_lower == "festival" and effective_style == "Formal":
        effective_style = "Indo-Western"
        override_reason = "Adapted Formal tailoring into Festive Indo-Western Bandhgala styling."

    resolved_season: SeasonName
    if season == "summer":
        resolved_season = "summer"
    elif season == "monsoon":
        resolved_season = "monsoon"
    elif season == "winter":
        resolved_season = "winter"
    else:
        resolved_season = detect_indian_season()

    include_layer = resolved_season != "summer" or effective_style in (
        "Formal",
        "Indo-Western",
        "Techwear",
    )

    entry = CATALOGUE[effective_style]
    slots = ["top", *(["layer"] if include_layer else []), "bottom", "shoes", "accessory"]
    items: list[GarmentDict] = []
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
