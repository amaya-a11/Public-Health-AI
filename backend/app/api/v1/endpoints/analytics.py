"""
Usage analytics from real data: the chat_history collection (every question asked in the app)
and the vector store. Only aggregate counts are returned; question and answer text is encrypted
and never read here.

Records saved before the analytics fields were added (outcome, intent, latency, tokens) are
still counted in the totals; the per-field charts say how many records they are based on.
"""

import statistics
from collections import Counter
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException

from app.core.security import require_admin
from app.db.chromadb import get_chroma_collection
from app.db.mongodb import get_database
from app.services.commercial import LLM_PRICES, USD_TO_LKR

router = APIRouter(prefix="/analytics", tags=["analytics"])

FIELDS = {"_id": 0, "status": 1, "outcome": 1, "disease": 1, "intent": 1, "intent_method": 1, "citations": 1,
          "pii_redacted": 1, "latency_ms": 1, "llm_usage": 1, "generation_attempts": 1, "evaluator_verified": 1,
          "timestamp": 1}
MAX_RECORDS = 20_000


def _outcome(doc: Dict[str, Any]) -> str:
    if doc.get("outcome"):
        return doc["outcome"]
    if doc.get("status") == "blocked":
        return "blocked"
    return "answered" if doc.get("citations") else "not_covered"  # older records: no citations = no answer


def _counts(values: List[str], top: int = 8) -> List[Dict[str, Any]]:
    total = len(values)
    return [{"label": k, "count": v, "share": round(v / total, 3)} for k, v in Counter(values).most_common(top)]


def _knowledge_base() -> Dict[str, Any]:
    try:
        col = get_chroma_collection("public_health_rag")
        metas = col.get(limit=col.count() or 1).get("metadatas") or []
        return {"chunks": len(metas), "documents": len({(m or {}).get("doc_id") for m in metas} - {None})}
    except Exception:
        return {"chunks": None, "documents": None}


@router.get("/summary")
async def analytics_summary(days: int = 14, current_user: dict = Depends(require_admin)) -> Dict[str, Any]:
    db = await get_database()
    if db is None:
        raise HTTPException(status_code=503, detail="Analytics database unavailable.")
    docs = await db.chat_history.find({}, FIELDS).sort("timestamp", -1).to_list(length=MAX_RECORDS)

    outcomes = [_outcome(d) for d in docs]
    detailed = [d for d in docs if d.get("intent")]
    latencies = sorted(d["latency_ms"] for d in docs if isinstance(d.get("latency_ms"), (int, float)))
    usage = [d["llm_usage"] for d in docs if d.get("llm_usage", {}).get("calls")]
    in_tok = sum(u.get("input_tokens", 0) for u in usage)
    out_tok = sum(u.get("output_tokens", 0) for u in usage)
    cost_usd = (in_tok * LLM_PRICES["input_per_m"] + out_tok * LLM_PRICES["output_per_m"]) / 1_000_000
    citations = [c for d in docs for c in d.get("citations") or []]

    # Questions per day for the last `days` days (UTC), zero-filled
    today = datetime.now(timezone.utc).date()
    per_day = Counter((d.get("timestamp") or "")[:10] for d in docs)
    daily = [{"date": (today - timedelta(days=i)).isoformat(), "count": per_day.get((today - timedelta(days=i)).isoformat(), 0)}
             for i in range(days - 1, -1, -1)]

    answered = outcomes.count("answered")
    return {
        "total_questions": len(docs),
        "first_question_at": docs[-1].get("timestamp") if docs else None,
        "outcomes": _counts(outcomes),
        "answered_rate": round(answered / len(docs), 3) if docs else None,
        "blocked": outcomes.count("blocked"),
        "pii_redacted": sum(1 for d in docs if d.get("pii_redacted")),
        # "Public Health" is the chat endpoint's default when the Router found no disease name
        "by_disease": _counts([d.get("disease") if d.get("disease") not in (None, "", "Public Health")
                               else "No disease named" for d in docs]),
        "by_intent": {"records": len(detailed), "items": _counts([d["intent"] for d in detailed])},
        "intent_method": _counts([d.get("intent_method") or "rules" for d in detailed]),
        "by_source": {"citations": len(citations),
                      "items": _counts([c.get("source") or "Not recorded (older answers)" for c in citations])},
        "top_documents": _counts([c.get("title") or "Untitled" for c in citations], top=6),
        "latency": {"records": len(latencies),
                    "mean_ms": round(statistics.mean(latencies)) if latencies else None,
                    "median_ms": round(statistics.median(latencies)) if latencies else None,
                    "p95_ms": latencies[min(len(latencies) - 1, int(0.95 * len(latencies)))] if latencies else None},
        "revisions": sum(1 for d in detailed if (d.get("generation_attempts") or 0) > 1),
        "llm": {"records": len(usage), "input_tokens": in_tok, "output_tokens": out_tok,
                "cost_usd": round(cost_usd, 4), "cost_lkr": round(cost_usd * USD_TO_LKR, 2)},
        "daily": daily,
        "knowledge_base": _knowledge_base(),
    }
