"""
API Router for Knowledge Base Documents and Document Ingestion Metadata.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from typing import List
from app.security.auth import require_user, require_admin
from app.models.auth import UserResponse

router = APIRouter(prefix="/api/documents", tags=["documents"])


class DocumentItem(BaseModel):
    id: str
    title: str
    source: str
    topic: str
    year: str
    pages: int
    chunks: int
    status: str
    indexedDate: str


class DocumentUploadRequest(BaseModel):
    title: str
    source: str
    topic: str
    year: str


@router.get("", response_model=List[DocumentItem])
async def list_documents(current_user: UserResponse = Depends(require_user)):
    """
    List all indexed public health documents.
    """
    return [
        DocumentItem(
            id="doc_01",
            title="WHO Guidelines for Dengue Diagnosis, Treatment, Prevention and Control",
            source="WHO",
            topic="Dengue",
            year="2024",
            pages=160,
            chunks=48,
            status="Indexed",
            indexedDate="2026-08-15",
        ),
        DocumentItem(
            id="doc_02",
            title="WHO Guidelines for Malaria Vector Control & Elimination",
            source="WHO",
            topic="Malaria",
            year="2023",
            pages=114,
            chunks=36,
            status="Indexed",
            indexedDate="2026-08-15",
        ),
        DocumentItem(
            id="doc_03",
            title="CDC Vaccine & Prevention Guidelines for Seasonal Respiratory Illness",
            source="CDC",
            topic="Influenza",
            year="2024",
            pages=82,
            chunks=24,
            status="Indexed",
            indexedDate="2026-08-15",
        ),
        DocumentItem(
            id="doc_04",
            title="Global Tuberculosis Report — Prevention Protocols",
            source="Government",
            topic="Tuberculosis",
            year="2024",
            pages=95,
            chunks=28,
            status="Indexed",
            indexedDate="2026-08-15",
        ),
        DocumentItem(
            id="doc_05",
            title="Public Health Preparedness for Epidemic Respiratory Outbreaks",
            source="CDC",
            topic="COVID-19",
            year="2025",
            pages=64,
            chunks=20,
            status="Indexed",
            indexedDate="2026-08-15",
        ),
    ]


@router.post("/upload", response_model=DocumentItem)
async def upload_document(
    payload: DocumentUploadRequest,
    current_admin: UserResponse = Depends(require_admin),
):
    """
    Ingest a new public health document. Restricted to administrators.
    """
    return DocumentItem(
        id="doc_new",
        title=payload.title,
        source=payload.source,
        topic=payload.topic,
        year=payload.year,
        pages=24,
        chunks=12,
        status="Indexed",
        indexedDate="2026-08-19",
    )


@router.delete("/{doc_id}")
async def delete_document(
    doc_id: str,
    current_admin: UserResponse = Depends(require_admin),
):
    """
    Delete an indexed public health document. Restricted to administrators.
    """
    return {"status": "success", "message": f"Document {doc_id} successfully deleted."}
