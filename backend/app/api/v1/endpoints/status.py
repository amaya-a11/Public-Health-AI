"""
System status: live checks of every component, measured when the page asks (nothing hard-coded).

- MongoDB Atlas: ping, with round-trip time
- Vector store: chunks and documents actually indexed, embedding model, retrieval method
- Agents: each of the five agents is sent a real phai-agent/1.0 envelope over HTTP with an empty
  payload. A healthy agent authenticates it and answers with a protocol "error" reply listing the
  missing input fields, without running any model, so the check proves the agent is reachable,
  speaks the protocol and checks its contract, at no Gemini cost.
- Gemini: whether a key is configured (a live call would use quota)
"""

import time
import uuid

import httpx
from fastapi import APIRouter, Depends

from app.agents.protocol import (
    AGENT_CONTRACTS, AGENT_KEY_HEADER, PIPELINE_ORDER, PROTOCOL_VERSION, AgentMessage,
    agent_base_url, agent_shared_secret,
)
from app.core.config import get_settings
from app.core.security import require_admin
from app.db.chromadb import get_chroma_collection
from app.db.mongodb import get_database

settings = get_settings()
router = APIRouter(prefix="/status", tags=["status"])


def _ms(started: float) -> int:
    return round((time.perf_counter() - started) * 1000)


async def _check_mongo() -> dict:
    started = time.perf_counter()
    try:
        db = await get_database()
        if db is None:
            return {"status": "offline", "detail": "MONGODB_URI not configured"}
        await db.command("ping")
        return {"status": "ok", "latency_ms": _ms(started), "detail": "ping answered"}
    except Exception as err:
        return {"status": "error", "latency_ms": _ms(started), "detail": type(err).__name__}


def _check_vector_store() -> dict:
    started = time.perf_counter()
    try:
        col = get_chroma_collection("public_health_rag")
        stored = col.get(limit=col.count() or 1)
        docs = {(m or {}).get("doc_id") for m in stored.get("metadatas") or []}
        return {"status": "ok" if col.count() else "empty", "latency_ms": _ms(started),
                "chunks": col.count(), "documents": len(docs - {None}),
                "embedding_model": settings.gemini_embedding_model.split("/")[-1],
                "retrieval": "hybrid: BM25 keyword + vector cosine similarity"}
    except Exception as err:
        return {"status": "error", "latency_ms": _ms(started), "detail": type(err).__name__}


async def _check_agents() -> list:
    results = []
    async with httpx.AsyncClient(base_url=agent_base_url(), timeout=5) as client:
        for name in PIPELINE_ORDER:
            contract = AGENT_CONTRACTS[name]
            ping = AgentMessage(conversation_id=f"health_{uuid.uuid4().hex[:8]}", sender="status",
                                recipient=name, type="request", payload={})
            started = time.perf_counter()
            row = {"name": name, "title": contract.title, "endpoint": f"POST {contract.endpoint}",
                   "inputs": len(contract.inputs), "outputs": len(contract.outputs)}
            try:
                resp = await client.post(contract.endpoint, json=ping.model_dump(),
                                         headers={AGENT_KEY_HEADER: agent_shared_secret()})
                body = resp.json() if resp.status_code == 200 else {}
                healthy = (body.get("protocol") == PROTOCOL_VERSION and body.get("sender") == name
                           and body.get("in_reply_to") == ping.message_id and "missing input" in (body.get("error") or ""))
                row.update(status="ok" if healthy else "error", latency_ms=_ms(started), http_status=resp.status_code,
                           detail="replied with a valid envelope and checked its contract" if healthy
                           else f"unexpected reply (HTTP {resp.status_code})")
            except httpx.HTTPError as err:
                row.update(status="error", latency_ms=_ms(started), detail=f"unreachable: {type(err).__name__}")
            results.append(row)
    return results


@router.get("/health")
async def detailed_health(current_user: dict = Depends(require_admin)):
    """Live health of the database, vector store, the five agents (over HTTP) and the LLM configuration."""
    mongo = await _check_mongo()
    vector = _check_vector_store()
    agents = await _check_agents()
    gemini = {"status": "ok" if settings.gemini_api_key else "offline",
              "detail": f"{settings.gemini_chat_model} (key configured)" if settings.gemini_api_key else "no GEMINI_API_KEY"}
    parts = [mongo["status"], vector["status"], gemini["status"]] + [a["status"] for a in agents]
    return {
        "status": "ok" if all(p == "ok" for p in parts) else "degraded",
        "app": settings.app_name,
        "environment": settings.app_env,
        "protocol": PROTOCOL_VERSION,
        "checked_at": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "services": {"mongodb_atlas": mongo, "vector_store": vector, "gemini": gemini},
        "agents": agents,
    }
