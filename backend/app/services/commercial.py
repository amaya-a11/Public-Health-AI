"""
Commercialisation plan: pricing tiers, unit costs and deployment options.

Costs are not guessed: the token counts come from scripts/measure_costs.py (real prompts and
answers, counted by Gemini), and the provider prices below were read from the providers' public
price pages on the date in PRICES_CHECKED. build_plan() combines them so every tier shows its
worst-case variable cost, gross margin and break-even point. Update the constants when prices change.
"""

import json
from pathlib import Path
from typing import Any, Dict, Optional

RESULTS_DIR = Path(__file__).resolve().parents[2] / "evaluation" / "results"

PRICES_CHECKED = "2026-09-30"
USD_TO_LKR = 340  # planning rate; CBSL indicative rate was 336.66 on 2026-06-30, rounded up for safety

# USD per 1M tokens, paid tier (the free tier may use prompts to improve Google products, so production
# must use the paid tier: health questions are user data)
LLM_PRICES = {
    "chat_model": "gemini-3.5-flash-lite",
    "input_per_m": 0.30,
    "output_per_m": 2.50,
    # gemini-embedding-001 is no longer on the price page; Gemini Embedding 2's price is used as the upper bound
    "embedding_per_m": 0.20,
    "source": "https://ai.google.dev/gemini-api/docs/pricing",
}

# Monthly USD, list prices on PRICES_CHECKED
INFRA_ITEMS = {
    "droplet_4gb": {"label": "App server, 2 vCPU / 4 GB (DigitalOcean Basic)", "usd": 24.00,
                    "source": "https://www.digitalocean.com/pricing/droplets"},
    "droplet_8gb": {"label": "App server, 4 vCPU / 8 GB (DigitalOcean Basic)", "usd": 48.00,
                    "source": "https://www.digitalocean.com/pricing/droplets"},
    "atlas_flex": {"label": "MongoDB Atlas Flex (max)", "usd": 30.00, "source": "https://www.mongodb.com/pricing"},
    "atlas_m10": {"label": "MongoDB Atlas M10 dedicated", "usd": 56.94, "source": "https://www.mongodb.com/pricing"},
}
OVERHEAD = 0.20  # backups, domain/TLS, monitoring, payment fees: assumed 20% on top of infrastructure

# If the measurements are missing, use the values measured on 2026-09-30 (27 evaluation questions)
FALLBACK_USAGE = {"input_tokens": {"mean": 1597.2, "p95": 1794}, "output_tokens": {"mean": 119.7, "p95": 225},
                  "embedding_tokens": {"mean": 11, "p95": 16}}
FALLBACK_KB = {"tokens_per_chunk": 84, "chunks_per_document": 229}

MAX_LLM_CALLS = 2  # first answer + one Evaluator-requested revision (rag_agents.MAX_GENERATION_ATTEMPTS)

DEPLOYMENTS = [
    {
        "id": "pilot", "name": "Pilot / shared SaaS",
        "for": "Trial customers and the first Professional teams",
        "stack": "Docker Compose on one server: React build served by Nginx, FastAPI app, the five agent endpoints "
                 "(phai-agent/1.0 over HTTP), vector store on disk; MongoDB Atlas Flex; Gemini paid tier",
        "items": ["droplet_4gb", "atlas_flex"],
        "capacity": "About 10 concurrent users; limited by Gemini rate limits, not the server",
    },
    {
        "id": "production", "name": "Production multi-tenant SaaS",
        "for": "Professional and Enterprise subscribers",
        "stack": "Two app servers behind a load balancer (agents can be split onto their own server because they "
                 "already talk over HTTP), MongoDB Atlas M10 with backups, CI/CD from GitHub, HTTPS, uptime monitoring",
        "items": ["droplet_8gb", "droplet_8gb", "atlas_m10"],
        "capacity": "Hundreds of users; each agent service scales separately",
    },
    {
        "id": "private", "name": "Private / government deployment",
        "for": "Ministry of Health, provincial health departments, hospitals with data-residency rules",
        "stack": "Same containers installed in the customer's own data centre or Lanka Government Cloud; "
                 "self-hosted MongoDB; the customer's own Gemini (Vertex AI) or an on-premise open-weight model; "
                 "the customer's documents never leave their network",
        "items": ["droplet_8gb", "atlas_m10"],  # reference sizing: equivalent hardware, paid by the customer
        "capacity": "Sized per customer",
        "customer_hosted": True,
    },
]

# Monthly prices in LKR. Question quotas are fair-use limits that also cap our variable cost.
TIERS = [
    {
        "id": "trial", "name": "Free trial", "price_lkr": 0, "billing": "14 days",
        "users": 3, "questions": 300, "private_docs": 0, "deployment": "pilot",
        "audience": "Evaluate the product",
        "features": ["WHO / CDC / Ministry of Health knowledge base", "Cited answers and agent trace",
                     "Safety guardrails and PII redaction"],
    },
    {
        "id": "professional", "name": "Professional", "price_lkr": 14_900, "billing": "per month",
        "users": 10, "questions": 5_000, "private_docs": 20, "deployment": "production",
        "audience": "MOH offices, NGO programme teams, research groups",
        "features": ["Everything in trial", "Up to 20 own PDFs, added by the team admin", "Search and chat history",
                     "Responsible AI and evaluation dashboard", "Email support"],
    },
    {
        "id": "enterprise", "name": "Enterprise", "price_lkr": 59_900, "billing": "per month",
        "users": 50, "questions": 30_000, "private_docs": 200, "deployment": "production",
        "audience": "Hospitals, private health networks, research institutes",
        "features": ["Everything in Professional", "200 private documents", "Admin and user roles",
                     "REST API access for their own systems", "Priority support, 99.5% uptime target",
                     "Audit log export (roadmap)"],
    },
    {
        "id": "government", "name": "Government / private deployment", "price_lkr": 150_000,
        "billing": "per month (annual licence)", "setup_lkr": 750_000,
        "users": None, "questions": None, "private_docs": None, "deployment": "private",
        "audience": "Ministry of Health, provincial health services, emergency response units",
        "features": ["Installed on their own servers or government cloud", "Unlimited users and documents",
                     "Their own source collections", "Staff training", "Dedicated support",
                     "Sinhala / Tamil questions (roadmap)"],
    },
]
OVERAGE_LKR_PER_QUESTION = 3        # above the quota, about 4x the worst-case cost of a question
ANNUAL_DISCOUNT_MONTHS = 2          # pay 10 months, get 12


def _load(name: str) -> Optional[Dict[str, Any]]:
    path = RESULTS_DIR / name
    try:
        return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None
    except (OSError, ValueError):
        return None


def _usd(tokens: float, per_m: float) -> float:
    return tokens * per_m / 1_000_000


def unit_costs() -> Dict[str, Any]:
    measured = _load("cost_latest.json")
    usage = measured["per_question"] if measured else FALLBACK_USAGE
    kb = measured["knowledge_base"] if measured else FALLBACK_KB
    p = LLM_PRICES

    def per_question(stat: str, calls: int) -> float:
        return calls * (_usd(usage["input_tokens"][stat], p["input_per_m"])
                        + _usd(usage["output_tokens"][stat], p["output_per_m"])) \
            + 2 * _usd(usage["embedding_tokens"][stat], p["embedding_per_m"])  # up to 2 retrieval attempts

    typical = per_question("mean", 1)
    worst = per_question("p95", MAX_LLM_CALLS)
    doc = _usd(kb["tokens_per_chunk"] * kb["chunks_per_document"], p["embedding_per_m"])
    return {
        "measured": bool(measured),
        "measured_at": measured["meta"]["run_at"] if measured else "2026-09-30",
        "method": (measured["meta"]["mode"] if measured else "from_eval"),
        "questions_measured": measured["meta"]["questions"] if measured else 27,
        "tokens": {"input_mean": usage["input_tokens"]["mean"], "input_p95": usage["input_tokens"]["p95"],
                   "output_mean": usage["output_tokens"]["mean"], "output_p95": usage["output_tokens"]["p95"]},
        "question_usd": round(typical, 6), "question_worst_usd": round(worst, 6),
        "question_lkr": round(typical * USD_TO_LKR, 3), "question_worst_lkr": round(worst * USD_TO_LKR, 3),
        "document_usd": round(doc, 5), "document_lkr": round(doc * USD_TO_LKR, 2),
        "knowledge_base": kb,
        # Blocked and out-of-scope questions never reach the LLM (the Safety / Retrieval agents route
        # around it), so they cost only the embedding: the worst case above treats every question as answered.
    }


def _deployment_cost(dep: Dict[str, Any]) -> float:
    return round(sum(INFRA_ITEMS[i]["usd"] for i in dep["items"]) * (1 + OVERHEAD), 2)


def build_plan() -> Dict[str, Any]:
    units = unit_costs()
    deployments = [{**d, "monthly_usd": _deployment_cost(d), "monthly_lkr": round(_deployment_cost(d) * USD_TO_LKR),
                    "items": [INFRA_ITEMS[i] for i in d["items"]]} for d in DEPLOYMENTS]
    by_id = {d["id"]: d for d in deployments}

    tiers = []
    for t in TIERS:
        row = dict(t)
        if t["questions"]:
            variable_usd = t["questions"] * units["question_worst_usd"] + (t["private_docs"] or 0) * units["document_usd"]
            row["variable_cost_lkr"] = round(variable_usd * USD_TO_LKR)
            row["variable_cost_usd"] = round(variable_usd, 2)
            if t["price_lkr"]:
                margin = t["price_lkr"] - row["variable_cost_lkr"]
                row["contribution_lkr"] = margin
                row["gross_margin"] = round(margin / t["price_lkr"], 3)
                row["breakeven_customers"] = -(-by_id[t["deployment"]]["monthly_lkr"] // margin)  # ceil
        row["price_usd"] = round(t["price_lkr"] / USD_TO_LKR, 2)
        tiers.append(row)

    return {
        "prices_checked": PRICES_CHECKED,
        "usd_to_lkr": USD_TO_LKR,
        "llm_prices": LLM_PRICES,
        "overhead": OVERHEAD,
        "units": units,
        "tiers": tiers,
        "overage_lkr_per_question": OVERAGE_LKR_PER_QUESTION,
        "annual_discount_months": ANNUAL_DISCOUNT_MONTHS,
        "deployments": deployments,
        "market": {
            "segments": ["Government health services (MOH, provincial departments)", "Hospitals and private health networks",
                         "Research organisations and universities", "NGOs and international health programmes",
                         "Emergency and outbreak response units"],
            "model": "B2B / B2G SaaS subscription, plus licensed private deployment",
            "revenue_streams": ["Subscriptions", "Private deployment licences and setup fees",
                                "Integration and customisation", "Training and support"],
            "value": ["Answers in seconds instead of searching long guideline PDFs",
                      "Every answer cites the page it came from",
                      "Only approved official sources, with safety guardrails",
                      "Costs well under one rupee per question"],
        },
    }
