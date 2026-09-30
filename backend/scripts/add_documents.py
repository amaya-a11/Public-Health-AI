"""
Ingest a batch of PDFs from data/raw into the knowledge base (vector store + MongoDB catalog),
exactly like the admin "Upload Document" button does.

Usage (from backend/, with the venv active, and with the backend server STOPPED - a running
server keeps its own in-memory copy of the vector store and would overwrite these additions):
    python scripts/add_documents.py

Already-indexed files are skipped, so the script can be re-run after a Gemini quota stop.
The vector store file is backed up before anything is written.
"""

import asyncio
import shutil
import sys
from datetime import datetime
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from app.services.ingestion_service import (  # noqa: E402
    IngestionService, DuplicateDocumentError, EmbeddingQuotaError,
)

RAW_DIR = BACKEND_DIR / "data" / "raw"
STORE_PATH = BACKEND_DIR / "data" / "chroma_db" / "public_health_rag_store.json"

# Smallest first, so a quota stop still leaves the most documents indexed.
DOCUMENTS = [
    {"file": "WHO_Dengue_Vaccines_Position_Paper_2024.pdf",
     "title": "WHO position paper on dengue vaccines (May 2024)", "source": "WHO", "topic": "Dengue", "year": "2024"},
    {"file": "CDC_Preventing_Malaria_in_Travelers_2014.pdf",
     "title": "Preventing Malaria in Travelers", "source": "CDC", "topic": "Malaria", "year": "2014"},
    {"file": "WHO_World_Malaria_Report_2025_Executive_Summary.pdf",
     "title": "World Malaria Report 2025 - Executive Summary", "source": "WHO", "topic": "Malaria", "year": "2025"},
    {"file": "WHO_SEARO_Chikungunya_Clinical_Management.pdf",
     "title": "Guidelines on Clinical Management of Chikungunya Fever", "source": "WHO", "topic": "Chikungunya", "year": "2008"},
    {"file": "WHO_SEARO_Chikungunya_Prevention_and_Control.pdf",
     "title": "Guidelines for Prevention and Control of Chikungunya Fever", "source": "WHO", "topic": "Chikungunya", "year": "2009"},
    {"file": "WHO_Guidelines_Malaria_Vector_Control.pdf",
     "title": "Guidelines for Malaria Vector Control", "source": "WHO", "topic": "Malaria", "year": "2019"},
    {"file": "SriLanka_MoH_Dengue_Management_Guidelines_2023.pdf",
     "title": "Guidelines on Management of Dengue Fever & Dengue Haemorrhagic Fever (Sri Lanka)",
     "source": "Ministry of Health Sri Lanka", "topic": "Dengue", "year": "2023"},
]


async def main():
    if STORE_PATH.exists():
        backup = STORE_PATH.with_name(f"public_health_rag_store.before_add_{datetime.now():%Y%m%d_%H%M%S}.json")
        shutil.copy2(STORE_PATH, backup)
        print(f"Backed up vector store to {backup.name}")

    added, skipped = [], []
    for doc in DOCUMENTS:
        path = RAW_DIR / doc["file"]
        if not path.exists():
            print(f"MISSING  {doc['file']}")
            continue
        try:
            record = await IngestionService.process_and_ingest_pdf(
                filename=doc["file"], file_bytes=path.read_bytes(), uploaded_by="admin",
                title=doc["title"], source=doc["source"], topic=doc["topic"], year=doc["year"],
            )
            added.append(doc["file"])
            print(f"ADDED    {doc['file']}: {record['page_count']} pages, {record['chunk_count']} chunks ({record['doc_id']})")
        except DuplicateDocumentError:
            skipped.append(doc["file"])
            print(f"SKIPPED  {doc['file']} (already indexed)")
        except EmbeddingQuotaError as err:
            print(f"STOPPED  {doc['file']}: quota reached after {err.done}/{err.total} chunks (saved). "
                  "Re-run after the quota resets to continue.")
            break
        except Exception as err:
            print(f"FAILED   {doc['file']}: {err}")

    print(f"\nDone: {len(added)} added, {len(skipped)} already present. Restart the backend to use them.")


if __name__ == "__main__":
    asyncio.run(main())
