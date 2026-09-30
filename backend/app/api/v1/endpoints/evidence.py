"""
Evidence Explorer endpoints: search and browse the passages actually indexed in the knowledge base.
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from app.core.security import require_admin
from app.core.protection import clean_question, rate_limit
from google.api_core.exceptions import ResourceExhausted
from app.services.retrieval_service import search_chunks, keyword_search, indexed_documents

router = APIRouter(prefix="/evidence", tags=["evidence"])


@router.get("/search")
def search_evidence(
    query: str,
    top_k: int = Query(default=5, ge=1, le=20),
    current_user: dict = Depends(require_admin),
):
    """Hybrid search (the same retrieval the Retrieval agent uses): distinct chunks above the relevance cutoff."""
    rate_limit("evidence", limit=20, window_seconds=60, key=current_user.get("username", ""))
    query = clean_question(query)
    try:
        chunks = search_chunks(query, top_k=top_k)
    except ResourceExhausted:
        raise HTTPException(status_code=429, detail="Semantic search needs the Gemini embedding quota, which is "
                                                    "used up for today. Keyword search still works.")
    evidence_list = [
        {
            "id": c["id"],
            "text": c["text"],
            "similarity_score": c["score"],
            "metadata": c["metadata"],
        }
        for c in chunks
    ]

    return {
        "query": query,
        "count": len(evidence_list),
        "evidence": evidence_list
    }


@router.get("/browse")
def browse_evidence(
    q: str = "",
    doc_id: str = "",
    source: str = "",
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0),
    current_user: dict = Depends(require_admin),
):
    """Keyword (BM25) search or plain browsing of the indexed passages; no embedding call, so it
    always works. Also returns the indexed documents for the filters."""
    q = clean_question(q) if q.strip() else ""
    result = keyword_search(q, doc_id=doc_id, source=source, limit=limit, offset=offset)
    docs = indexed_documents()
    return {"query": q, **result, "documents": docs, "sources": sorted({d["source"] for d in docs})}
