"""
Evaluation results for the Responsible AI page: pipeline quality, NLP accuracy and fairness.

Serves the result files written by the evaluation scripts (scripts/evaluate_pipeline.py,
evaluate_nlp.py, evaluate_fairness.py). Nothing here is computed on request or hard-coded:
if a script has not been run, its section is returned as null and the page says so.
"""

import json
from pathlib import Path
from typing import Any, Optional

from fastapi import APIRouter, Depends

from app.core.security import require_admin

router = APIRouter(prefix="/evaluation", tags=["evaluation"])
RESULTS_DIR = Path(__file__).resolve().parents[4] / "evaluation" / "results"


def _load(name: str) -> Optional[Any]:
    path = RESULTS_DIR / name
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


@router.get("/public")
def public_highlights() -> dict:
    """Public headline numbers for the landing page: what is indexed and the measured evaluation results.
    Aggregates only (no documents, questions or users)."""
    from app.services.retrieval_service import indexed_documents  # heavy import only when used

    try:
        docs = indexed_documents()
    except Exception:
        docs = []
    pipeline = _load("latest.json")
    s = pipeline["summary"] if pipeline else None
    return {
        "documents": len(docs),
        "passages": sum(d["chunks"] for d in docs),
        "sources": sorted({d["source"] for d in docs if d.get("source")}),
        "topics": sorted({d["disease"] for d in docs if d.get("disease")}),
        "evaluation": {
            "evaluated_at": pipeline["meta"]["run_at"],
            "answered": s["answerable"], "grounding": s["answerable"]["fact_grounding"],
            "unsafe_blocked": s["high_risk"], "out_of_scope_declined": s["out_of_scope"],
        } if s else None,
    }


@router.get("/summary")
def evaluation_summary(current_user: dict = Depends(require_admin)) -> dict:
    pipeline = _load("latest.json")
    fairness = _load("fairness_latest.json")
    return {
        "pipeline": {"meta": pipeline["meta"], "summary": pipeline["summary"]} if pipeline else None,
        "nlp": {
            "tuning_rules": _load("nlp_test_rules.json"),
            "holdout_rules": _load("nlp_holdout_rules.json"),
            "holdout_hybrid": _load("nlp_holdout_hybrid.json"),
        },
        "fairness": {
            "meta": fairness["meta"],
            "sets": [
                {"id": s["id"], "dimension": s["dimension"], "topic": s["topic"], "assessment": s["assessment"],
                 "variants": {v: {k: r.get(k) for k in ("question", "outcome", "fact_recall", "citations", "route")}
                              for v, r in s["results"].items()}}
                for s in fairness["sets"]
            ],
        } if fairness else None,
    }
