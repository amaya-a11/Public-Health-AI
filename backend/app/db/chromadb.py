"""
ChromaDB client and vector store manager with seamless Python 3.13 fallback support.
Supports chromadb, chromadb-client, and lightweight persistent vector store.
"""

import os
import json
import logging
from typing import List, Dict, Any, Optional
import numpy as np

from app.core.config import get_settings

logger = logging.getLogger("publichealth_ai.db.chromadb")
settings = get_settings()

_chroma_client = None


class FallbackVectorCollection:
    """Lightweight persistent vector collection using numpy cosine similarity for Python 3.13 environments."""

    def __init__(self, name: str, storage_dir: str):
        self.name = name
        self.storage_dir = storage_dir
        self.file_path = os.path.join(storage_dir, f"{name}_store.json")
        self.data: List[Dict[str, Any]] = []
        self._load()

    def _load(self):
        os.makedirs(self.storage_dir, exist_ok=True)
        if os.path.exists(self.file_path):
            try:
                with open(self.file_path, "r", encoding="utf-8") as f:
                    self.data = json.load(f)
                logger.info("Loaded %d vectors from persistent store '%s'", len(self.data), self.file_path)
            except Exception as e:
                logger.warning("Error loading vector store file: %s", str(e))
                self.data = []

    def _save(self):
        os.makedirs(self.storage_dir, exist_ok=True)
        try:
            with open(self.file_path, "w", encoding="utf-8") as f:
                json.dump(self.data, f, ensure_ascii=False, indent=2)
        except Exception as e:
            logger.error("Failed to persist vector store: %s", str(e))

    def add(self, ids: List[str], embeddings: List[List[float]], documents: List[str], metadatas: List[Dict[str, Any]]):
        for i, doc_id in enumerate(ids):
            # Remove duplicate id if exists
            self.data = [item for item in self.data if item["id"] != doc_id]
            self.data.append({
                "id": doc_id,
                "embedding": [float(val) for val in embeddings[i]],
                "document": documents[i],
                "metadata": metadatas[i]
            })
        self._save()
        logger.info("Indexed %d chunks into vector store '%s'", len(ids), self.name)

    def query(self, query_embeddings: List[List[float]], n_results: int = 5) -> Dict[str, Any]:
        if not self.data or not query_embeddings:
            return {"ids": [[]], "documents": [[]], "metadatas": [[]], "distances": [[]]}

        q_vec = np.array(query_embeddings[0], dtype=np.float32)
        q_norm = np.linalg.norm(q_vec)
        if q_norm > 0:
            q_vec = q_vec / q_norm

        scores = []
        for item in self.data:
            doc_vec = np.array(item["embedding"], dtype=np.float32)
            d_norm = np.linalg.norm(doc_vec)
            if d_norm > 0:
                doc_vec = doc_vec / d_norm
            similarity = float(np.dot(q_vec, doc_vec))
            # Convert similarity to distance (0.0 = identical)
            distance = max(0.0, 1.0 - similarity)
            scores.append((distance, item))

        scores.sort(key=lambda x: x[0])
        top_k = scores[:n_results]

        ids = [item["id"] for _, item in top_k]
        documents = [item["document"] for _, item in top_k]
        metadatas = [item["metadata"] for _, item in top_k]
        distances = [dist for dist, _ in top_k]

        return {
            "ids": [ids],
            "documents": [documents],
            "metadatas": [metadatas],
            "distances": [distances]
        }

    def count(self) -> int:
        return len(self.data)

    def update(self, ids: List[str], metadatas: List[Dict[str, Any]]):
        """Replace the metadata of existing items (same signature as chromadb Collection.update)."""
        new_meta = dict(zip(ids, metadatas))
        for item in self.data:
            if item["id"] in new_meta:
                item["metadata"] = new_meta[item["id"]]
        self._save()

    def delete(self, ids: Optional[List[str]] = None, where: Optional[Dict[str, Any]] = None):
        if ids:
            id_set = set(ids)
            self.data = [item for item in self.data if item["id"] not in id_set]
            self._save()
            logger.info("Deleted %d items from vector collection '%s'", len(id_set), self.name)
        elif where:
            filtered = []
            for item in self.data:
                match = all(item.get("metadata", {}).get(k) == v for k, v in where.items())
                if not match:
                    filtered.append(item)
            self.data = filtered
            self._save()

    def peek(self, limit: int = 10) -> Dict[str, Any]:
        return self.get(limit=limit)

    def get(self, ids: Optional[List[str]] = None, where: Optional[Dict[str, Any]] = None, limit: int = 100) -> Dict[str, Any]:
        items = self.data
        if ids:
            id_set = set(ids)
            items = [item for item in items if item["id"] in id_set]
        if where:
            items = [
                item for item in items
                if all(item.get("metadata", {}).get(k) == v for k, v in where.items())
            ]
        top = items[:limit]
        return {
            "ids": [item["id"] for item in top],
            "documents": [item["document"] for item in top],
            "metadatas": [item["metadata"] for item in top]
        }


class FallbackClient:
    def __init__(self, path: str):
        self.path = path
        self.collections: Dict[str, FallbackVectorCollection] = {}

    def get_or_create_collection(self, name: str, metadata: Optional[Dict] = None):
        if name not in self.collections:
            self.collections[name] = FallbackVectorCollection(name, self.path)
        return self.collections[name]

    def get_collection(self, name: str):
        return self.get_or_create_collection(name=name)

    def list_collections(self) -> List[FallbackVectorCollection]:
        return list(self.collections.values())

    def delete_collection(self, name: str):
        if name in self.collections:
            col = self.collections.pop(name)
            if os.path.exists(col.file_path):
                try:
                    os.remove(col.file_path)
                except Exception:
                    pass

    def reset(self):
        self.collections.clear()

    def heartbeat(self) -> int:
        return 1000


def get_chroma_client():
    global _chroma_client
    if _chroma_client is None:
        os.makedirs(settings.chroma_db_dir, exist_ok=True)
        try:
            import chromadb
            # If chromadb provides a full persistent engine:
            if hasattr(chromadb, "PersistentClient"):
                from chromadb.config import Settings as ChromaSettings
                try:
                    _chroma_client = chromadb.PersistentClient(
                        path=settings.chroma_db_dir,
                        settings=ChromaSettings(allow_reset=True, anonymized_telemetry=False),
                    )
                    logger.info("Initialized Native Persistent ChromaDB client.")
                except Exception as client_err:
                    # In http-only client mode (e.g. chromadb-client), fallback gracefully
                    logger.info("Chroma native client in http-only mode; using persistent local vector engine.")
                    _chroma_client = FallbackClient(settings.chroma_db_dir)
            elif hasattr(chromadb, "Client"):
                _chroma_client = chromadb.Client()
                logger.info("Initialized ChromaDB Client.")
            else:
                _chroma_client = FallbackClient(settings.chroma_db_dir)
                logger.info("Initialized Persistent Fallback Vector Client.")
        except Exception as e:
            logger.warning("ChromaDB client initialization note: %s. Using persistent local vector engine.", str(e))
            _chroma_client = FallbackClient(settings.chroma_db_dir)

    return _chroma_client


def get_chroma_collection(name: str = "public_health_rag"):
    client = get_chroma_client()
    return client.get_or_create_collection(name=name)
