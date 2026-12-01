"""Curated Indian-market search query builder & local JSON cache helper."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, List
from urllib.parse import quote_plus

CACHE_PATH = Path(__file__).resolve().parent.parent / "database" / "cache.json"


def build_shopping_queries(items: List[Dict[str, object]], budget: str) -> List[Dict[str, str]]:
    tier_hint = {
        "budget": "under 1500 INR",
        "midrange": "premium quality India",
        "premium": "luxury designer India",
    }.get(budget, "India")

    results: List[Dict[str, str]] = []
    for item in items:
        name = str(item.get("name", ""))
        query = f"{name} men {tier_hint}".strip()
        results.append(
            {
                "slot": str(item.get("slot", "")),
                "name": name,
                "search_query": query,
                "myntra_search": f"https://www.myntra.com/{quote_plus(name.lower().replace(' ', '-'))}",
                "ajio_search": f"https://www.ajio.com/search/?text={quote_plus(name)}",
            }
        )
    return results


def read_cache() -> Dict[str, object]:
    if not CACHE_PATH.exists():
        return {"recent_queries": []}
    try:
        return json.loads(CACHE_PATH.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {"recent_queries": []}


def record_cache_entry(key: str, payload: Dict[str, object]) -> None:
    data = read_cache()
    entries = list(data.get("recent_queries", []))  # type: ignore[arg-type]
    entries.insert(0, {"key": key, "total_inr": payload.get("total_inr", 0), "style": payload.get("style", "")})
    data["recent_queries"] = entries[:25]
    CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
    CACHE_PATH.write_text(json.dumps(data, indent=2), encoding="utf-8")
