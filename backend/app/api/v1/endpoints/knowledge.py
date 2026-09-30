"""
Knowledge Base Catalog & PDF Ingestion API Endpoint (Admin Restricted).
"""

import logging
from collections import Counter
from typing import List, Optional
from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException, status, Query
from pydantic import BaseModel, field_validator
from app.core.security import require_admin
from app.core.protection import rate_limit, validate_pdf
from app.services.ingestion_service import IngestionService, DuplicateDocumentError, EmbeddingQuotaError
from app.db.mongodb import get_database
from app.db.chromadb import get_chroma_collection

logger = logging.getLogger("publichealth_ai.knowledge")
router = APIRouter(prefix="/knowledge", tags=["knowledge"])


@router.post("/upload")
async def upload_pdf(
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
    source: Optional[str] = Form(None),
    topic: Optional[str] = Form(None),
    year: Optional[str] = Form(None),
    current_user: dict = Depends(require_admin)
):
    """Upload and index PDF public health document into ChromaDB and MongoDB (Admin restricted)."""
    rate_limit("upload", limit=10, window_seconds=3600, key=current_user.get("username", ""))
    content = await file.read()
    filename = validate_pdf(file.filename, content)

    # Topic is free text in the upload form: tidy spacing so "  chikungunya " is stored cleanly
    topic = " ".join(topic.split())[:60] if topic else None

    try:
        result = await IngestionService.process_and_ingest_pdf(
            filename=filename,
            file_bytes=content,
            uploaded_by=current_user.get("username", "admin"),
            title=title,
            source=source,
            topic=topic,
            year=year
        )
        return {
            "status": "success",
            "message": f"Successfully ingested '{filename}' into vector store and catalog.",
            "document": result
        }
    except DuplicateDocumentError as e:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(e))
    except EmbeddingQuotaError as e:
        logger.warning("Upload of %s paused by embedding quota: %d/%d chunks saved", file.filename, e.done, e.total)
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=str(e))
    except Exception as e:
        logger.error("Document ingestion failed: %s", str(e), exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Ingestion failed: {str(e)}"
        )


@router.get("/documents")
async def list_documents(limit: int = Query(default=100, ge=1, le=500), current_user: dict = Depends(require_admin)):
    """List catalog of ingested public health documents."""
    docs = []
    try:
        db = await get_database()
        if db is not None:
            cursor = db.documents.find({}, {"_id": 0})
            docs = await cursor.to_list(length=limit)
    except Exception as err:
        logger.warning("Failed to query MongoDB documents collection: %s", str(err))
        docs = []

    # MongoDB unavailable or empty: list what is actually in the vector store (no invented values;
    # size and upload details are unknown there, so they are left empty)
    if not docs:
        try:
            col = get_chroma_collection("public_health_rag")
            seen_docs = {}
            for m in col.get(limit=col.count() or 1).get("metadatas") or []:
                if not m or "doc_id" not in m:
                    continue
                d = seen_docs.setdefault(m["doc_id"], {
                    "doc_id": m["doc_id"], "filename": m.get("filename", ""), "title": m.get("title", ""),
                    "source": m.get("source", ""), "disease": m.get("disease", ""), "file_size": None,
                    "page_count": 0, "chunk_count": 0, "uploaded_by": None, "uploaded_at": None,
                    "status": "PROCESSED"})
                d["chunk_count"] += 1
                d["page_count"] = max(d["page_count"], m.get("page_number", 1) or 1)
            docs = list(seen_docs.values())
        except Exception as chroma_err:
            logger.warning("Vector store catalog lookup failed: %s", str(chroma_err))

    # The catalog must match what can actually be searched: a document whose chunks are missing from
    # the vector store (e.g. lost in a rebuild) is marked NOT_INDEXED instead of claiming PROCESSED
    try:
        col = get_chroma_collection("public_health_rag")
        indexed = Counter((m or {}).get("doc_id") for m in col.get(limit=col.count() or 1).get("metadatas") or [])
        for d in docs:
            d["indexed_chunks"] = indexed.get(d.get("doc_id"), 0)
            if not d["indexed_chunks"]:
                d["status"] = "NOT_INDEXED"
    except Exception as chroma_err:
        logger.warning("Vector store index check failed: %s", str(chroma_err))

    return {"documents": docs}


@router.get("/documents/{doc_id}")
async def get_document(doc_id: str, current_user: dict = Depends(require_admin)):
    """Retrieve specific document metadata by ID."""
    doc = None
    try:
        db = await get_database()
        if db is not None:
            doc = await db.documents.find_one({"doc_id": doc_id}, {"_id": 0})
    except Exception as err:
        logger.warning("Error fetching document %s from DB: %s", doc_id, str(err))

    if not doc:
        catalog = (await list_documents(current_user=current_user))["documents"]
        for d in catalog:
            if d.get("doc_id") == doc_id:
                return {"document": d}
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Document '{doc_id}' not found."
        )

    return {"document": doc}


class DocumentUpdateRequest(BaseModel):
    title: Optional[str] = None
    source: Optional[str] = None
    topic: Optional[str] = None
    year: Optional[str] = None

    @field_validator("title", "source", "topic", "year", mode="before")
    @classmethod
    def strip_blank(cls, v):
        if v is None:
            return None
        v = str(v).strip()
        return v or None


@router.patch("/documents/{doc_id}")
async def update_document(
    doc_id: str,
    payload: DocumentUpdateRequest,
    admin_user: dict = Depends(require_admin)
):
    """Edit a document's title/source/topic/year in the catalog and on every vector chunk (Admin restricted).
    Only metadata changes, so no re-embedding (and no Gemini quota) is needed."""
    changes = payload.model_dump(exclude_none=True)
    if not changes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Nothing to update.")
    if "year" in changes and not (changes["year"].isdigit() and len(changes["year"]) == 4):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Year must be a 4-digit number.")
    if "topic" in changes:
        changes["disease"] = changes["topic"]  # retrieval and the catalog read either field

    try:
        col = get_chroma_collection("public_health_rag")
        stored = col.get(where={"doc_id": doc_id}, limit=1_000_000)
        chunk_ids = stored["ids"]
        if chunk_ids:
            col.update(ids=chunk_ids, metadatas=[{**m, **changes} for m in stored["metadatas"]])

        catalog_matched = 0
        db = await get_database()
        if db is not None:
            catalog_matched = (await db.documents.update_many({"doc_id": doc_id}, {"$set": changes})).matched_count

        if not catalog_matched and not chunk_ids:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Document '{doc_id}' not found.")

        logger.info("Admin %s edited document %s: %s", admin_user.get("username"), doc_id, changes)
        return {"status": "success", "doc_id": doc_id, "updated": changes, "chunks_updated": len(chunk_ids)}
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Failed to update document %s: %s", doc_id, str(e))
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to update document: {str(e)}"
        )


@router.delete("/documents/{doc_id}")
async def delete_document(
    doc_id: str,
    admin_user: dict = Depends(require_admin)
):
    """Delete document from MongoDB and vector index (Admin restricted)."""
    try:
        catalog_deleted = 0
        db = await get_database()
        if db is not None:
            catalog_deleted = (await db.documents.delete_many({"doc_id": doc_id})).deleted_count

        # Remove chunks from vector collection so the document no longer appears in answers
        col = get_chroma_collection("public_health_rag")
        chunk_ids = col.get(where={"doc_id": doc_id}, limit=1_000_000)["ids"]
        if chunk_ids:
            col.delete(ids=chunk_ids)

        if not catalog_deleted and not chunk_ids:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Document '{doc_id}' not found.")

        logger.info("Admin %s deleted document %s (%d chunks)", admin_user.get("username"), doc_id, len(chunk_ids))
        return {
            "status": "success",
            "message": f"Document '{doc_id}' deleted from catalog and vector store.",
            "chunks_removed": len(chunk_ids),
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Failed to delete document %s: %s", doc_id, str(e))
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to delete document: {str(e)}"
        )
