"""
Vector Evidence Search and Metadata Browsing Endpoints.
"""

from fastapi import APIRouter
from app.db.chromadb import get_chroma_collection
from app.services.ingestion_service import IngestionService

router = APIRouter(prefix="/evidence", tags=["evidence"])


@router.get("/search")
async def search_evidence(query: str, top_k: int = 5):
    """Raw vector similarity search in ChromaDB persistent vector store."""
    collection = get_chroma_collection("public_health_rag")
    query_vector = IngestionService.generate_embeddings([query])[0]

    evidence_list = []
    try:
        results = collection.query(
            query_embeddings=[query_vector],
            n_results=top_k
        )

        if results and results.get("documents") and len(results["documents"]) > 0:
            docs = results["documents"][0]
            metas = results["metadatas"][0]
            ids = results["ids"][0]
            distances = results.get("distances", [[0.0] * len(docs)])[0]

            for i in range(len(docs)):
                evidence_list.append({
                    "id": ids[i],
                    "text": docs[i],
                    "similarity_score": round(float(1.0 - distances[i]), 4) if i < len(distances) else 0.85,
                    "metadata": metas[i]
                })
    except Exception:
        pass

    return {
        "query": query,
        "count": len(evidence_list),
        "evidence": evidence_list
    }
