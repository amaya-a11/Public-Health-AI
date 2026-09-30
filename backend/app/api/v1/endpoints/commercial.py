"""
Commercialisation endpoints.

- GET /commercial/pricing (public, no login): the plans a customer can buy. No internal numbers.
- GET /commercial/plan (admins): the full plan with measured unit costs, margins and deployment
  options, computed in app/services/commercial.py.
"""

from fastapi import APIRouter, Depends

from app.core.security import require_admin
from app.services.commercial import ANNUAL_DISCOUNT_MONTHS, OVERAGE_LKR_PER_QUESTION, TIERS, USD_TO_LKR, build_plan

router = APIRouter(prefix="/commercial", tags=["commercial"])

PUBLIC_TIER_FIELDS = ("id", "name", "price_lkr", "billing", "setup_lkr", "users", "questions", "private_docs",
                      "audience", "features")


@router.get("/pricing")
def pricing() -> dict:
    """Public: the plans shown on the landing page and the Plans page (no internal numbers)."""
    return {
        "tiers": [{**{k: t.get(k) for k in PUBLIC_TIER_FIELDS}, "price_usd": round(t["price_lkr"] / USD_TO_LKR, 2)}
                  for t in TIERS],
        "overage_lkr_per_question": OVERAGE_LKR_PER_QUESTION,
        "annual_discount_months": ANNUAL_DISCOUNT_MONTHS,
    }


@router.get("/plan")
def commercial_plan(current_user: dict = Depends(require_admin)) -> dict:
    return build_plan()
