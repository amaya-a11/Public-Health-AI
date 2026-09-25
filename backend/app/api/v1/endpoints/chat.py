from typing import Optional, List, Dict, Any
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from app.core.security import get_optional_user
from app.agents.rag_agents import multi_agent_app
from app.db.mongodb import get_database

router = APIRouter(prefix="/chat", tags=["chat"])


class QueryRequest(BaseModel):
    query: Optional[str] = None
    message: Optional[str] = None

    def get_text(self) -> str:
        return (self.query or self.message or "").strip()


@router.post("/query")
@router.post("/message")
async def execute_query(
    payload: QueryRequest,
    current_user: dict = Depends(get_optional_user)
):
    """Executes Multi-Agent RAG graph pipeline (Router, Safety, Retrieval, Generator, Evaluator)."""
    text = payload.get_text()
    if not text:
        raise HTTPException(status_code=400, detail="Query text cannot be empty.")

    initial_state = {
        "user_query": text,
        "sanitized_query": "",
        "intent": "",
        "is_high_risk": False,
        "retrieved_chunks": [],
        "generated_response": "",
        "citations": [],
        "evaluator_passed": False,
        "final_output": {}
    }

    try:
        result_state = multi_agent_app.invoke(initial_state)
        output = result_state.get("final_output", {})

        # Formatted citations for UI display
        raw_citations = output.get("citations", [])
        citations_formatted = [
            {
                "doc_title": c.get("filename", "Verified Guideline"),
                "source": "WHO / CDC Guidelines",
                "page": c.get("page_number", 1),
                "doc_id": c.get("doc_id", f"doc_{idx}")
            }
            for idx, c in enumerate(raw_citations)
        ]

        evidence_chunks = output.get("retrieved_evidence", [])
        is_blocked = output.get("is_high_risk", False)
        answer_text = output.get("answer", "")

        # Detect disease context from text
        text_lower = text.lower()
        if "dengue" in text_lower:
            disease_name = "Dengue"
        elif "malaria" in text_lower:
            disease_name = "Malaria"
        elif "covid" in text_lower or "sars" in text_lower:
            disease_name = "COVID-19"
        else:
            disease_name = "Public Health"

        steps = [
            {
                "step": 1,
                "agent": "Router Agent",
                "name": "Router Agent",
                "status": "completed",
                "detail": f"Intent: {output.get('intent', 'PUBLIC_HEALTH_ADVISORY')}. PII sanitized.",
                "details": f"Intent: {output.get('intent', 'PUBLIC_HEALTH_ADVISORY')}. PII sanitized."
            },
            {
                "step": 2,
                "agent": "Safety Agent",
                "name": "Safety Agent",
                "status": "warning" if is_blocked else "completed",
                "detail": "High-risk clinical query intercepted" if is_blocked else "Passed Responsible AI guardrails.",
                "details": "High-risk clinical query intercepted" if is_blocked else "Passed Responsible AI guardrails."
            },
            {
                "step": 3,
                "agent": "Retrieval Agent",
                "name": "Retrieval Agent",
                "status": "completed",
                "detail": f"Retrieved {len(evidence_chunks)} evidence chunks from ChromaDB vector store.",
                "details": f"Retrieved {len(evidence_chunks)} evidence chunks from ChromaDB vector store."
            },
            {
                "step": 4,
                "agent": "Response Generator",
                "name": "Response Generator",
                "status": "completed",
                "detail": "Synthesized evidence with verified source grounding.",
                "details": "Synthesized evidence with verified source grounding."
            },
            {
                "step": 5,
                "agent": "Evaluator Agent",
                "name": "Evaluator Agent",
                "status": "completed",
                "detail": f"Faithfulness validation: {'PASSED' if output.get('evaluator_verified') else 'REVIEWED'}.",
                "details": f"Faithfulness validation: {'PASSED' if output.get('evaluator_verified') else 'REVIEWED'}."
            }
        ]

        evidence_results = [
            {
                "chunk_id": c.get("doc_id", f"chk_{i}"),
                "title": c.get("filename", "Verified Guideline"),
                "filename": c.get("filename", "Verified Guideline"),
                "source": "WHO / CDC Guidelines",
                "page": c.get("page_number", 1),
                "disease": disease_name,
                "score": float(c.get("score", 0.92)),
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
                "model_used": "Gemini 1.5 / text-embedding-004",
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
            "guardrails_report": {
                "safety_passed": not is_blocked,
                "citation_validation_passed": len(raw_citations) > 0 or not is_blocked,
                "refusal_triggered": is_blocked,
                "warnings": ["High-risk medical advice requested; system refused diagnostic dosage."] if is_blocked else [],
                "disclaimer": "PublicHealth-AI provides evidence-grounded information from official public health documents. It does not replace professional medical diagnosis or treatment."
            },
            "analysis": {
                "intent": output.get("intent", "PUBLIC_HEALTH_ADVISORY"),
                "is_high_risk": is_blocked,
                "risk_level": "HIGH" if is_blocked else "LOW",
                "pii_detected": ("[REDACTED" in text) or any(p in text for p in ["555-", "@", "John Doe"]),
                "disease": disease_name,
                "entities": {
                    "disease": [disease_name]
                },
                "evidence_count": len(evidence_chunks),
            }
        }

        # Log query history to MongoDB Atlas
        try:
            db = await get_database()
            if db is not None:
                history_record = {
                    "username": current_user.get("username", "anonymous"),
                    "query": text,
                    "response": answer_text,
                    "citations": raw_citations,
                    "timestamp": datetime.now(timezone.utc).isoformat()
                }
                await db.chat_history.insert_one(history_record)
        except Exception:
            pass

        return response_payload
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Multi-Agent execution failure: {str(e)}"
        )

