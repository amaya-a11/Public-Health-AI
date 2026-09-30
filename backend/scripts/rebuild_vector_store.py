"""
Rebuild the chat vector store (data/chroma_db/public_health_rag_store.json) from vetted sources
with real Gemini embeddings, sentence-aware chunks and corrected metadata.

Usage (from backend/):
    python scripts/rebuild_vector_store.py [--backup PATH]

--backup points at a copy of the previous store; it is only needed to recover the
WHO dengue fact sheet, whose original PDF is not on disk.

Embeddings are cached in data/chroma_db/embedding_cache.json. If the Gemini daily quota
runs out, the store keeps every finished document and a later run resumes from the cache.
"""

import argparse
import hashlib
import json
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings  # noqa: E402
from app.services.ingestion_service import IngestionService, EMBED_BATCH_SIZE  # noqa: E402
from google.api_core.exceptions import ResourceExhausted  # noqa: E402

settings = get_settings()
RAW_DIR = BACKEND_DIR / "data" / "raw"
STORE_PATH = BACKEND_DIR / "data" / "chroma_db" / "public_health_rag_store.json"
CACHE_PATH = BACKEND_DIR / "data" / "chroma_db" / "embedding_cache.json"
DEFAULT_BACKUP = BACKEND_DIR / "data" / "chroma_db" / "public_health_rag_store.backup.json"

# doc_ids match the existing MongoDB catalog records where one exists
# Ordered small-first so the free-tier daily quota (1000 chunks) covers the most documents
PDF_SOURCES = [
    {
        "doc_id": "doc_cdc_malaria_guidelines_2021",
        "file": "cdc_131221_DS1.pdf",
        "title": "Treatment of Malaria: Guidelines for Clinicians (United States)",
        "source": "CDC", "disease": "Malaria", "year": "2021",
    },
    {
        "doc_id": "doc_who_dengue_guidelines_2009",
        "file": "9789241547871_eng.pdf",
        "title": "Dengue: Guidelines for Diagnosis, Treatment, Prevention and Control",
        "source": "WHO", "disease": "Dengue", "year": "2009",
    },
    {
        "doc_id": "doc_who_erc_guidelines_2017",
        "file": "9789241550208-eng.pdf",
        "title": "Communicating Risk in Public Health Emergencies",
        "source": "WHO", "disease": "Emergency Risk Communication", "year": "2017",
    },
]

FACT_SHEET = {
    "doc_id": "doc_9d8d00dd",
    "file": "Fact_Sheet_WHD_2014_EN_1629.pdf",
    "title": "Dengue and Severe Dengue Fact Sheet (World Health Day 2014)",
    "source": "WHO", "disease": "Dengue", "year": "2014",
}
# The old chunker used 500-char windows stepping by 400, so consecutive chunks share 100 chars
OLD_CHUNK_OVERLAP = 100


def pages_from_old_store(backup_path: Path, doc_id: str):
    """Reassemble full page text from the old fixed-window chunks of one document."""
    items = json.loads(backup_path.read_text(encoding="utf-8"))
    chunks = sorted(
        (x for x in items if x["metadata"].get("doc_id") == doc_id),
        key=lambda x: x["metadata"]["chunk_index"],
    )
    pages = {}
    for c in chunks:
        page = c["metadata"]["page_number"]
        if page not in pages:
            pages[page] = c["document"]
        else:
            pages[page] += c["document"][OLD_CHUNK_OVERLAP:]
    return [{"page_number": p, "text": t} for p, t in sorted(pages.items())]


def load_cache():
    if CACHE_PATH.exists():
        return json.loads(CACHE_PATH.read_text(encoding="utf-8"))
    return {}


def cache_key(text):
    return hashlib.sha256(f"{settings.gemini_embedding_model}|{settings.embedding_dim}|{text}".encode("utf-8")).hexdigest()


def embed_with_cache(texts, cache):
    """Embed only texts missing from the cache, saving after every batch so a quota stop loses nothing."""
    missing = [t for t in dict.fromkeys(texts) if cache_key(t) not in cache]
    for i in range(0, len(missing), EMBED_BATCH_SIZE):
        batch = missing[i:i + EMBED_BATCH_SIZE]
        for text, emb in zip(batch, IngestionService.generate_embeddings(batch)):
            cache[cache_key(text)] = emb
        CACHE_PATH.write_text(json.dumps(cache), encoding="utf-8")
        print(f"    embedded {min(i + EMBED_BATCH_SIZE, len(missing))}/{len(missing)} new chunks", flush=True)
    return [cache[cache_key(t)] for t in texts]


def build_records(meta, pages, content_hash, cache):
    chunks = IngestionService.chunk_text(pages, settings.chunk_size, settings.chunk_overlap)
    print(f"  {meta['file']}: {len(pages)} pages -> {len(chunks)} chunks", flush=True)
    embeddings = embed_with_cache([c["text"] for c in chunks], cache)
    return [
        {
            "id": f"{meta['doc_id']}_c{c['chunk_index']}",
            "embedding": emb,
            "document": c["text"],
            "metadata": {
                "doc_id": meta["doc_id"],
                "filename": meta["file"],
                "title": meta["title"],
                "source": meta["source"],
                "topic": meta["disease"],
                "disease": meta["disease"],
                "year": meta["year"],
                "page_number": c["page_number"],
                "chunk_index": c["chunk_index"],
                "content_hash": content_hash,
            },
        }
        for c, emb in zip(chunks, embeddings)
    ]


def load_source_pages(meta, backup_path):
    if meta is FACT_SHEET:
        pages = pages_from_old_store(backup_path, FACT_SHEET["doc_id"])
        return pages, hashlib.sha256("".join(p["text"] for p in pages).encode("utf-8")).hexdigest()
    data = (RAW_DIR / meta["file"]).read_bytes()
    return IngestionService.extract_text_from_pdf(data), hashlib.sha256(data).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--backup", type=Path, default=DEFAULT_BACKUP)
    args = parser.parse_args()

    sources = list(PDF_SOURCES)
    if args.backup.exists():
        sources.insert(1, FACT_SHEET)
    else:
        print(f"  Skipping {FACT_SHEET['file']}: backup store {args.backup} not found.")

    cache = load_cache()
    records, done = [], []
    for meta in sources:
        pages, content_hash = load_source_pages(meta, args.backup)
        try:
            records += build_records(meta, pages, content_hash, cache)
        except ResourceExhausted:
            print()
            print(f"Gemini embedding quota exhausted while embedding {meta['file']}.")
            print("Progress is cached; run this script again after the quota resets to continue.")
            break
        done.append(meta["file"])
        # Rewrite after each finished document so completed sources are searchable immediately
        STORE_PATH.write_text(json.dumps(records, ensure_ascii=False), encoding="utf-8")

    pending = [m["file"] for m in sources if m["file"] not in done]
    print()
    print(f"Store has {len(records)} chunks from: {', '.join(done) or 'nothing yet'}")
    if pending:
        print(f"Still pending: {', '.join(pending)}")
        sys.exit(1)


if __name__ == "__main__":
    main()
