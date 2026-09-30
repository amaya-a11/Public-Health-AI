import time
import uuid
from collections import Counter
from typing import Optional, List, Dict, Any
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from app.core.security import require_user, is_admin
from app.core.protection import clean_question, rate_limit, encrypt_text, decrypt_text
from app.agents.orchestrator import run_pipeline, AgentProtocolError
from app.agents.rag_agents import NOT_COVERED_MESSAGE, QUOTA_EXHAUSTED_MESSAGE, UNAVAILABLE_MESSAGE
from app.nlp.entities import group_entities
from app.db.mongodb import get_database
from app.core.config import get_settings

settings = get_settings()


router = APIRouter(prefix="/chat", tags=["chat"])


AGENT_TITLES = {"router": "Router Agent", "safety": "Safety Agent", "retrieval": "Retrieval Agent",
                "generator": "Response Generator", "evaluator": "Evaluator Agent"}
ACTION_STATUS = {"block": "blocked", "insufficient_evidence": "no_results", "revise": "warning", "challenge": "warning",
                 "accept_unverified": "warning", "stop": "failed"}


def _steps_from_trace(trace: List[Dict[str, Any]], router_detail: str) -> List[Dict[str, Any]]:
    """Pipeline cards for the UI from the route the agents actually took: one card per agent turn
    (a revised answer shows the Generator twice), plus 'skipped' cards for agents that never ran."""
    steps, ran = [], set()
    for t in trace:
        agent, decision = t.get("agent"), t.get("decision") or {}
        ran.add(agent)
        detail = router_detail if agent == "router" else decision.get("reason", "")
        nxt = decision.get("next")
        steps.append({
            "step": len(steps) + 1, "agent": AGENT_TITLES.get(agent, agent), "name": AGENT_TITLES.get(agent, agent),
            "status": ACTION_STATUS.get(decision.get("action"), "completed"),
            "decision": decision.get("action"), "next": nxt,
            "detail": detail + (f" Next: {AGENT_TITLES.get(nxt, nxt)}." if nxt and nxt != "end" else ""),
        })
        steps[-1]["details"] = steps[-1]["detail"]
    for agent in ("retrieval", "generator"):
        if agent not in ran:
            reason = "Skipped: the question was blocked by the Safety agent." if "safety" in ran and any(
                (t.get("decision") or {}).get("action") == "block" for t in trace) else "Skipped: no usable evidence, so the LLM was not called."
            steps.append({"step": len(steps) + 1, "agent": AGENT_TITLES[agent], "name": AGENT_TITLES[agent],
                          "status": "skipped", "decision": "skipped", "detail": reason, "details": reason})
    return steps


def _outcome(is_blocked: bool, answer: str, citations: list) -> str:
    """How a question ended: answered (with citations), blocked (safety), not_covered, or unavailable."""
    if is_blocked:
        return "blocked"
    if answer == NOT_COVERED_MESSAGE:
        return "not_covered"
    if answer in (QUOTA_EXHAUSTED_MESSAGE, UNAVAILABLE_MESSAGE):
        return "unavailable"
    return "answered" if citations else "uncited"


class QueryRequest(BaseModel):
    query: Optional[str] = None
    message: Optional[str] = None

    def get_text(self) -> str:
        return (self.query or self.message or "").strip()


@router.post("/query")
@router.post("/message")
async def execute_query(
    payload: QueryRequest,
    current_user: dict = Depends(require_user)
):
    """Executes Multi-Agent RAG graph pipeline (Router, Safety, Retrieval, Generator, Evaluator)."""
    # 15 questions a minute per user: stops abuse and keeps within the free Gemini quota
    rate_limit("chat", limit=15, window_seconds=60, key=current_user.get("username", ""))
    text = clean_question(payload.get_text())

    try:
        started = time.perf_counter()
        result_state = await run_pipeline(text)
        latency_ms = round((time.perf_counter() - started) * 1000)
        protocol_trace = result_state.get("protocol_trace", [])
        output = result_state.get("final_output", {})

        # Formatted citations for UI display
        raw_citations = output.get("citations") or []
        citations_formatted = [
            {
                "ref": c.get("ref"),
                "doc_title": c.get("title") or c.get("filename"),
                "source": c.get("source", "Unknown source"),
                "page": c.get("page_number", 1),
                "doc_id": c.get("doc_id", f"doc_{idx}")
            }
            for idx, c in enumerate(raw_citations)
        ]

        evidence_chunks = output.get("retrieved_evidence") or []
        is_blocked = output.get("is_high_risk", False)
        answer_text = output.get("answer", "")

        entities = output.get("entities") or []
        entity_groups = group_entities(entities)
        diseases = entity_groups.get("DISEASE", [])
        disease_name = diseases[0].title() if diseases else "Public Health"
        intent = output.get("intent", "DISEASE_INFORMATION")
        intent_method = output.get("intent_method", "rules")
        confidence = output.get("intent_confidence")
        found = ", ".join(f"{e['normalized']} [{e['label']}]" for e in entities[:6]) or "none"
        router_detail = (f"Intent: {intent} ({intent_method}"
                         + (f", {confidence:.0%}" if isinstance(confidence, (int, float)) else "") + f"). "
                         + f"Entities: {found}. " + ("PII redacted." if output.get("pii_redacted") else "No PII found."))
        evaluator_verified = output.get("evaluator_verified", False)

        steps = _steps_from_trace(protocol_trace, router_detail)

        evidence_results = [
            {
                "ref": i + 1,
                "chunk_id": c.get("id", f"chk_{i}"),
                "title": c.get("title") or c.get("filename"),
                "filename": c.get("filename"),
                "source": c.get("source", "Unknown source"),
                "page": c.get("page_number", 1),
                "disease": c.get("disease") or disease_name,
                "score": float(c.get("score", 0.0)),
                "text": c.get("text", "")
            }
            for i, c in enumerate(evidence_chunks)
        ]

        response_payload = {
            "status": "blocked" if is_blocked else "success",
            "message": answer_text,
            "answer": answer_text,
            "is_high_risk": is_blocked,
            "response": {
                "answer": answer_text,
                "citations": citations_formatted,
                "sources": citations_formatted,
                "model_used": f"{settings.gemini_chat_model} / {settings.gemini_embedding_model.split('/')[-1]}",
            },
            "citations": citations_formatted,
            "sources": citations_formatted,
            "retrieval": {
                "total_results": len(evidence_chunks),
                "chunks": evidence_chunks,
                "results": evidence_results,
            },
            "retrieved_evidence": evidence_results,
            "steps": steps,
            "protocol_trace": protocol_trace,
            "route": [t.get("agent") for t in protocol_trace],
            "guardrails_report": {
                "safety_passed": not is_blocked,
                "citation_validation_passed": evaluator_verified,
                "refusal_triggered": is_blocked,
                "warnings": ["High-risk medical advice requested; system refused diagnostic dosage."] if is_blocked else [],
                "disclaimer": "PublicHealth-AI provides evidence-grounded information from official public health documents. It does not replace professional medical diagnosis or treatment."
            },
            "analysis": {
                "intent": intent,
                "intent_confidence": confidence,
                "intent_method": intent_method,
                "intent_cues": output.get("intent_cues") or [],
                "is_high_risk": is_blocked,
                "risk_level": "HIGH" if is_blocked else "LOW",
                "pii_detected": output.get("pii_redacted", False),
                "disease": disease_name,
                "entities": {label.lower(): names for label, names in entity_groups.items()},
                "entity_spans": entities,
                "analyzed_text": result_state.get("sanitized_query", ""),
                "spelling_corrections": output.get("spelling_corrections") or [],
                "evidence_count": len(evidence_chunks),
            }
        }

        # Plain-language explanation of how the answer was checked (shown to every user)
        response_payload["trust"] = {
            "outcome": _outcome(is_blocked, answer_text, raw_citations),
            "safety_checked": True,
            "blocked": is_blocked,
            "pii_redacted": bool(output.get("pii_redacted")),
            "citations": len(citations_formatted),
            "documents": sorted({c["doc_title"] for c in citations_formatted if c.get("doc_title")}),
            "sources": sorted({c["source"] for c in citations_formatted if c.get("source")}),
            "verified": bool(evaluator_verified),
            "revised": (output.get("generation_attempts") or 0) > 1,
        }
        # Least privilege: agent messages, routing and NLP internals are for admins only; users keep the
        # answer, its citations and the source passages (transparency)
        if not is_admin(current_user):
            for key in ("steps", "protocol_trace", "route", "analysis"):
                response_payload.pop(key, None)
            response_payload["retrieval"].pop("chunks", None)
            response_payload["response"].pop("model_used", None)

        # Log query history to MongoDB Atlas
        try:
            db = await get_database()
            if db is not None:
                # Data minimisation: store the REDACTED question (never the raw one with personal
                # details), and encrypt question and answer at rest
                history_record = {
                    "id": f"hist_{uuid.uuid4().hex[:12]}",
                    "username": current_user.get("username", "anonymous"),
                    "query_enc": encrypt_text(result_state.get("sanitized_query") or ""),
                    "response_enc": encrypt_text(answer_text),
                    "pii_redacted": bool(result_state.get("pii_redacted")),
                    "status": "blocked" if is_blocked else "answered",
                    "disease": disease_name,
                    "citations": [
                        {"ref": c.get("ref"), "title": c.get("title"), "source": c.get("source"),
                         "page_number": c.get("page_number")}
                        for c in raw_citations
                    ],
                    # Non-personal fields for the Analytics page (no question text)
                    "outcome": _outcome(is_blocked, answer_text, raw_citations),
                    "intent": intent,
                    "intent_method": intent_method,
                    "route": [t.get("agent") for t in protocol_trace],
                    "evidence_count": len(evidence_chunks),
                    "evaluator_verified": bool(evaluator_verified),
                    "generation_attempts": output.get("generation_attempts") or 0,
                    "llm_usage": output.get("llm_usage") or {},
                    "latency_ms": latency_ms,
                    "timestamp": datetime.now(timezone.utc).isoformat()
                }
                await db.chat_history.insert_one(history_record)
        except Exception:
            pass

        return response_payload
    except AgentProtocolError as e:
        raise HTTPException(status_code=502, detail=f"Agent communication failure: {e}")
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Multi-Agent execution failure: {str(e)}"
        )


def _history_item(doc: dict) -> Dict[str, Any]:
    """One history record as the user sees it (decrypted)."""
    return {
        "id": doc.get("id") or str(doc.get("_id")),
        "question": decrypt_text(doc["query_enc"]) if "query_enc" in doc else "[legacy record]",
        "answer": decrypt_text(doc["response_enc"]) if "response_enc" in doc else "",
        "status": doc.get("status", "answered"),
        "disease": doc.get("disease", "Public Health"),
        "pii_redacted": doc.get("pii_redacted", False),
        "citations": doc.get("citations", []),
        "timestamp": doc.get("timestamp"),
    }


@router.get("/history")
async def get_history(limit: int = Query(default=50, ge=1, le=200), current_user: dict = Depends(require_user)):
    """The logged-in user's own question history, newest first."""
    db = await get_database()
    if db is None:
        raise HTTPException(status_code=503, detail="History database unavailable.")
    cursor = db.chat_history.find({"username": current_user.get("username")}).sort("timestamp", -1).limit(limit)
    return {"history": [_history_item(doc) async for doc in cursor]}


@router.get("/stats")
async def my_stats(current_user: dict = Depends(require_user)):
    """The logged-in user's own usage for their Home page: counts only (no question text is decrypted)."""
    db = await get_database()
    if db is None:
        raise HTTPException(status_code=503, detail="History database unavailable.")
    docs = await db.chat_history.find(
        {"username": current_user.get("username")},
        {"_id": 0, "status": 1, "outcome": 1, "citations": 1, "disease": 1, "timestamp": 1},
    ).to_list(length=5000)

    def outcome(d: dict) -> str:
        if d.get("outcome"):
            return d["outcome"]
        if d.get("status") == "blocked":
            return "blocked"
        return "answered" if d.get("citations") else "not_covered"

    week_ago = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    outcomes = [outcome(d) for d in docs]
    topics = Counter(d["disease"] for d in docs if d.get("disease") and d["disease"] != "Public Health")
    return {
        "total": len(docs),
        "this_week": sum(1 for d in docs if (d.get("timestamp") or "") >= week_ago),
        "answered": outcomes.count("answered"),
        "blocked": outcomes.count("blocked"),
        "not_covered": outcomes.count("not_covered"),
        "sources_cited": sum(len(d.get("citations") or []) for d in docs),
        "top_topics": [{"label": k, "count": v} for k, v in topics.most_common(5)],
        "member_since": current_user.get("created_at"),
    }


@router.delete("/history/{history_id}")
async def delete_history_item(history_id: str, current_user: dict = Depends(require_user)):
    """Delete one of the user's own history records (right to erasure)."""
    db = await get_database()
    if db is None:
        raise HTTPException(status_code=503, detail="History database unavailable.")
    result = await db.chat_history.delete_one({"id": history_id, "username": current_user.get("username")})
    if not result.deleted_count:
        raise HTTPException(status_code=404, detail="History record not found.")
    return {"status": "success", "deleted": 1}


@router.delete("/history")
async def clear_history(current_user: dict = Depends(require_user)):
    """Delete ALL of the user's own history records."""
    db = await get_database()
    if db is None:
        raise HTTPException(status_code=503, detail="History database unavailable.")
    result = await db.chat_history.delete_many({"username": current_user.get("username")})
    return {"status": "success", "deleted": result.deleted_count}
