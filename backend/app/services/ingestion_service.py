"""
Document processing, PDF text extraction, semantic chunking, Gemini embeddings, and ingestion pipeline.
"""

import re
import json
import time
import uuid
import asyncio
import textwrap
import hashlib
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Dict, Any, Optional
import pypdf
from google.api_core.exceptions import ResourceExhausted

from app.core.config import get_settings
from app.db.mongodb import get_database
from app.db.chromadb import get_chroma_collection

logger = logging.getLogger("publichealth_ai.ingestion")
settings = get_settings()

try:
    import google.generativeai as genai
    if settings.gemini_api_key:
        genai.configure(api_key=settings.gemini_api_key)
except Exception as e:
    logger.warning("Could not initialize google.generativeai SDK: %s", str(e))


EMBED_BATCH_SIZE = 50
EMBED_MAX_RETRIES = 5
MIN_CHUNK_CHARS = 40
MIN_ALPHA_RATIO = 0.5
_SENTENCE_SPLIT = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9\"'(])|\n\n")


# Embeddings of a partly processed upload, one file per PDF (keyed by content hash). A quota stop
# keeps the finished batches here, so uploading the same PDF again only embeds the remaining chunks.
PROGRESS_DIR = Path(__file__).resolve().parents[2] / "data" / "chroma_db" / "ingest_progress"


class DuplicateDocumentError(ValueError):
    """Raised when an identical file has already been ingested."""


class EmbeddingQuotaError(RuntimeError):
    """Raised when the Gemini daily embedding quota runs out part-way through a document."""

    def __init__(self, done: int, total: int):
        self.done = done
        self.total = total
        super().__init__(
            f"Gemini's daily embedding quota was reached after {done} of {total} chunks. "
            "Progress is saved: upload the same PDF again after the quota resets "
            "(midnight Pacific time) and it will continue from there."
        )


def _is_daily_quota(err: Exception) -> bool:
    """A per-day quota won't recover within minutes, so retrying it only wastes time."""
    return "PerDay" in str(err)


class IngestionService:
    """PDF Ingestion Service for chunking, embedding generation, and vector store indexing."""

    @staticmethod
    def extract_text_from_pdf(file_bytes: bytes) -> List[Dict[str, Any]]:
        """Extract page-by-page text from raw PDF bytes using PyPDF."""
        import io
        reader = pypdf.PdfReader(io.BytesIO(file_bytes))
        pages = []
        for index, page in enumerate(reader.pages):
            text = page.extract_text() or ""
            if text.strip():
                pages.append({"page_number": index + 1, "text": text.strip()})
        return pages

    @staticmethod
    def clean_text(text: str) -> str:
        """Normalize extracted PDF text: drop broken glyphs, re-join hyphenated words, collapse whitespace."""
        # Unmapped glyphs (U+FFFD): apostrophe between letters, dash between digits, else a bullet to drop
        text = re.sub(r"(?<=[A-Za-z])\ufffd(?=[A-Za-z])", "'", text)
        text = re.sub(r"(?<=\d)\ufffd(?=\d)", "-", text)
        text = text.replace("\ufffd", "").replace("\u00a0", " ")
        text = re.sub(r"(\w)-\n(\w)", r"\1\2", text)
        # Keep paragraph breaks, flatten single line breaks inside paragraphs
        text = re.sub(r"[ \t]+\n", "\n", text)
        text = re.sub(r"\n\n+", "\n\n", text)
        text = re.sub(r"(?<!\n)\n(?!\n)", " ", text)
        text = re.sub(r"[ \t]{2,}", " ", text)
        return text.strip()

    @staticmethod
    def chunk_text(pages: List[Dict[str, Any]], chunk_size: int = 500, chunk_overlap: int = 100) -> List[Dict[str, Any]]:
        """Split each page on sentence boundaries into ~chunk_size pieces, carrying trailing sentences as overlap."""
        chunks = []
        chunk_idx = 0
        for page in pages:
            text = IngestionService.clean_text(page["text"])
            sentences = [
                piece
                for s in _SENTENCE_SPLIT.split(text) if s.strip()
                for piece in textwrap.wrap(s.strip(), chunk_size, break_long_words=False)
            ]
            current: List[str] = []
            for sentence in sentences:
                if current and len(" ".join(current + [sentence])) > chunk_size:
                    chunks.append({"chunk_index": chunk_idx, "page_number": page["page_number"], "text": " ".join(current)})
                    chunk_idx += 1
                    overlap: List[str] = []
                    for prev in reversed(current):
                        if len(" ".join([prev] + overlap)) > chunk_overlap:
                            break
                        overlap.insert(0, prev)
                    current = overlap
                current.append(sentence)
            if current:
                chunks.append({"chunk_index": chunk_idx, "page_number": page["page_number"], "text": " ".join(current)})
                chunk_idx += 1
        # Short fragments and symbol runs (TOC dot leaders, table rules) carry no evidence, only retrieval noise
        return [
            c for c in chunks
            if len(c["text"]) >= MIN_CHUNK_CHARS
            and sum(ch.isalpha() for ch in c["text"]) / len(c["text"]) >= MIN_ALPHA_RATIO
        ]

    @staticmethod
    def generate_embeddings(texts: List[str], task_type: str = "retrieval_document") -> List[List[float]]:
        """Embed texts with Gemini. Raises on failure: silently substituting fake vectors makes retrieval random."""
        if not texts:
            return []
        if not settings.gemini_api_key:
            raise RuntimeError("GEMINI_API_KEY is not set; cannot generate embeddings.")

        embeddings: List[List[float]] = []
        for i in range(0, len(texts), EMBED_BATCH_SIZE):
            batch = texts[i:i + EMBED_BATCH_SIZE]
            for attempt in range(EMBED_MAX_RETRIES):
                try:
                    result = genai.embed_content(
                        model=settings.gemini_embedding_model,
                        content=batch,
                        task_type=task_type,
                        output_dimensionality=settings.embedding_dim,
                    )
                    break
                except ResourceExhausted as err:
                    if attempt == EMBED_MAX_RETRIES - 1 or _is_daily_quota(err):
                        raise
                    wait = 2 ** attempt * 5
                    logger.info("Embedding rate limit hit; retrying in %ds", wait)
                    time.sleep(wait)
            embeddings.extend(result["embedding"])
        return embeddings

    @classmethod
    def embed_resumable(cls, texts: List[str], content_hash: str) -> List[List[float]]:
        """Embed a document's chunks, saving progress after every batch.

        Finished embeddings are stored in PROGRESS_DIR/<content_hash>.json. If the quota runs out,
        EmbeddingQuotaError is raised and the next upload of the same PDF reuses the saved batches
        instead of paying for them again. The progress file is removed by the caller on success.
        """
        PROGRESS_DIR.mkdir(parents=True, exist_ok=True)
        progress_path = PROGRESS_DIR / f"{content_hash}.json"
        # Keyed by model + dimension + text, so a change of embedding model never mixes vectors
        key = lambda t: hashlib.sha256(
            f"{settings.gemini_embedding_model}|{settings.embedding_dim}|{t}".encode("utf-8")
        ).hexdigest()

        done: Dict[str, List[float]] = {}
        if progress_path.exists():
            try:
                done = json.loads(progress_path.read_text(encoding="utf-8"))
                logger.info("Resuming upload: %d/%d chunks already embedded", len(done), len(texts))
            except Exception as e:
                logger.warning("Ignoring unreadable ingest progress file %s: %s", progress_path.name, e)

        missing = [t for t in dict.fromkeys(texts) if key(t) not in done]
        unique_total = len(set(texts))
        for i in range(0, len(missing), EMBED_BATCH_SIZE):
            batch = missing[i:i + EMBED_BATCH_SIZE]
            try:
                vectors = cls.generate_embeddings(batch)
            except ResourceExhausted:
                raise EmbeddingQuotaError(done=len(done), total=unique_total)
            for text, vec in zip(batch, vectors):
                done[key(text)] = vec
            progress_path.write_text(json.dumps(done), encoding="utf-8")

        return [done[key(t)] for t in texts]

    @staticmethod
    def clear_progress(content_hash: str) -> None:
        (PROGRESS_DIR / f"{content_hash}.json").unlink(missing_ok=True)

    @classmethod
    async def process_and_ingest_pdf(
        cls,
        filename: str,
        file_bytes: bytes,
        uploaded_by: str,
        title: Optional[str] = None,
        source: Optional[str] = None,
        topic: Optional[str] = None,
        year: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Complete ingestion pipeline: extract -> chunk -> embed -> index in ChromaDB & catalog in MongoDB."""
        content_hash = hashlib.sha256(file_bytes).hexdigest()
        collection = get_chroma_collection("public_health_rag")
        existing = collection.get(where={"content_hash": content_hash}, limit=1)
        if existing and existing.get("ids"):
            raise DuplicateDocumentError(
                f"This file is already indexed as '{existing['metadatas'][0].get('filename')}'."
            )

        doc_id = f"doc_{uuid.uuid4().hex[:8]}"
        pages = cls.extract_text_from_pdf(file_bytes)
        if not pages:
            raise ValueError("No extractable text found in uploaded PDF document.")

        doc_title = title or filename.replace("_", " ").replace(".pdf", "")
        doc_source = source or "WHO"
        doc_topic = topic or "Public Health"
        doc_year = str(year or datetime.now().year)

        chunks = cls.chunk_text(pages, chunk_size=settings.chunk_size, chunk_overlap=settings.chunk_overlap)
        texts = [c["text"] for c in chunks]
        # Run in a worker thread: embedding a large PDF takes minutes, and doing it on the event loop
        # would freeze every other request (chat, page loads) until it finished.
        embeddings = await asyncio.to_thread(cls.embed_resumable, texts, content_hash)

        # Index into ChromaDB persistent collection
        ids = [f"{doc_id}_c{c['chunk_index']}" for c in chunks]
        metadatas = [
            {
                "doc_id": doc_id,
                "filename": filename,
                "title": doc_title,
                "source": doc_source,
                "topic": doc_topic,
                "disease": doc_topic,
                "year": doc_year,
                "page_number": c["page_number"],
                "chunk_index": c["chunk_index"],
                "content_hash": content_hash,
            }
            for c in chunks
        ]

        collection.add(
            ids=ids,
            embeddings=embeddings,
            documents=texts,
            metadatas=metadatas
        )
        cls.clear_progress(content_hash)

        # Save document metadata in MongoDB Atlas
        doc_record = {
            "doc_id": doc_id,
            "filename": filename,
            "title": doc_title,
            "source": doc_source,
            "topic": doc_topic,
            "disease": doc_topic,
            "year": doc_year,
            "file_size": len(file_bytes),
            "page_count": len(pages),
            "chunk_count": len(chunks),
            "uploaded_by": uploaded_by,
            "uploaded_at": datetime.now(timezone.utc).isoformat(),
            "status": "PROCESSED",
            "content_hash": content_hash,
        }

        db = await get_database()
        if db is not None:
            try:
                await db.documents.insert_one(doc_record)
            except Exception as e:
                logger.warning("MongoDB record insertion warning: %s", str(e))
            doc_record.pop("_id", None)

        logger.info("Successfully ingested PDF '%s' (ID: %s, Chunks: %d)", filename, doc_id, len(chunks))
        return doc_record
