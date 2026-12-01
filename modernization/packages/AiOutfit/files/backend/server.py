"""FastAPI backend for AiOutfit (optional API companion to the 3D client app).

Run locally:
    pip install -r backend/requirements.txt
    uvicorn backend.server:app --host 0.0.0.0 --port 8000
"""
from __future__ import annotations

from typing import Any, Literal

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .outfit_ai import build_outfit_recommendation
from .product_search import build_shopping_queries, read_cache, record_cache_entry

app = FastAPI(
    title="AiOutfit Stylist API",
    version="2.0.0",
    description="Body-proportion & Indian-season aware outfit recommendation API.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


class OutfitRequest(BaseModel):
    height_cm: int = Field(default=176, ge=110, le=240)
    weight_kg: int = Field(default=70, ge=30, le=220)
    style: str = Field(default="Streetwear", max_length=40)
    budget: Literal["budget", "midrange", "premium"] = "midrange"
    occasion: str = Field(default="Everyday", max_length=40)
    season: Literal["auto", "summer", "monsoon", "winter"] | None = "auto"
    variant: int = Field(default=0, ge=0, le=100)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "AiOutfit Stylist API", "version": "2.0.0"}


@app.post("/api/recommend")
def recommend(req: OutfitRequest) -> dict[str, Any]:
    rec = build_outfit_recommendation(
        height_cm=req.height_cm,
        weight_kg=req.weight_kg,
        style=req.style,
        budget=req.budget,
        occasion=req.occasion,
        season=None if req.season == "auto" else req.season,
        variant=req.variant,
    )
    links = build_shopping_queries(rec["items"], req.budget)
    cache_key = f"{req.height_cm}x{req.weight_kg}:{rec['style']}:{req.budget}:{req.occasion}"
    record_cache_entry(cache_key, rec["total_inr"], rec["style"])
    return {**rec, "shopping_links": links}


@app.get("/api/cache")
def get_recent_cache() -> dict[str, list[dict[str, Any]]]:
    return read_cache()
