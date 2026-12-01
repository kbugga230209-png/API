"""Curated Indian-market search query builder & local JSON cache helper."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any
from urllib.parse import quote_plus

from .outfit_ai import GarmentDict

CACHE_PATH = Path(__file__).resolve().parent.parent / "database" / "cache.json"


def build_shopping_queries(items: list[GarmentDict], budget: str) -> list[dict[str, str]]:
    tier_hint = {
        "budget": "under 1500 INR",
        "midrange": "premium quality India",
        "premium": "luxury designer India",
    }.get(budget, "India")

    results: list[dict[str, str]] = []
    for item in items:
        name = item["name"]
        query = f"{name} men {tier_hint}".strip()
        results.append(
            {
                "slot": item["slot"],
                "name": name,
                "search_query": query,
                "myntra_search": f"https://www.myntra.com/{quote_plus(name.lower().replace(' ', '-'))}",
                "ajio_search": f"https://www.ajio.com/search/?text={quote_plus(name)}",
            }
        )
    return results


def read_cache() -> dict[str, list[dict[str, Any]]]:
    if not CACHE_PATH.exists():
        return {"recent_queries": []}
    try:
        raw = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
        if isinstance(raw, dict) and isinstance(raw.get("recent_queries"), list):
            return {"recent_queries": raw["recent_queries"]}
        return {"recent_queries": []}
    except (OSError, json.JSONDecodeError):
        return {"recent_queries": []}


def record_cache_entry(key: str, total_inr: int, style: str) -> None:
    data = read_cache()
    entries = list(data["recent_queries"])
    entries.insert(0, {"key": key, "total_inr": total_inr, "style": style})
    data["recent_queries"] = entries[:25]
    CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
    CACHE_PATH.write_text(json.dumps(data, indent=2), encoding="utf-8")
