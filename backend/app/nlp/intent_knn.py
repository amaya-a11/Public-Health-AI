"""
Embedding-based intent classification (k-nearest neighbours), used when the rule cues are weak.

The labelled questions in evaluation/nlp_test_set.json are the training examples: each is embedded
once with the same Gemini embedding model the search uses, and cached on disk. A new question is
classified by similarity-weighted voting among its k most similar examples. The question's own
embedding is the one the Retrieval agent needs anyway, so this costs no extra API call.
"""

import hashlib
import json
import logging
from collections import Counter
from pathlib import Path
from typing import Dict, List, Optional

import numpy as np

from app.core.config import get_settings

logger = logging.getLogger("publichealth_ai.nlp.knn")
settings = get_settings()

BACKEND_DIR = Path(__file__).resolve().parents[2]
EXAMPLES_PATH = BACKEND_DIR / "evaluation" / "nlp_test_set.json"
CACHE_PATH = BACKEND_DIR / "data" / "chroma_db" / "intent_examples_cache.json"
K = 3

_model: Optional[Dict[str, object]] = None


def _load_model() -> Dict[str, object]:
    """Example vectors + labels; embeds the examples on first use and caches them."""
    global _model
    if _model is not None:
        return _model

    examples = json.loads(EXAMPLES_PATH.read_text(encoding="utf-8"))["questions"]
    questions = [e["q"] for e in examples]
    labels = [e["intent"] for e in examples]
    key = hashlib.sha256(json.dumps([settings.gemini_embedding_model, settings.embedding_dim, questions]).encode()).hexdigest()

    vectors = None
    if CACHE_PATH.exists():
        cached = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
        if cached.get("key") == key:
            vectors = cached["vectors"]
    if vectors is None:
        from app.services.ingestion_service import IngestionService
        logger.info("Embedding %d intent examples (one-off, cached afterwards)", len(questions))
        vectors = IngestionService.generate_embeddings(questions, task_type="retrieval_query")
        CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
        CACHE_PATH.write_text(json.dumps({"key": key, "vectors": vectors}), encoding="utf-8")

    matrix = np.array(vectors, dtype=np.float32)
    matrix /= np.linalg.norm(matrix, axis=1, keepdims=True)
    _model = {"matrix": matrix, "labels": labels, "questions": questions}
    return _model


def classify_by_embedding(query_vector: List[float]) -> Dict[str, object]:
    """{intent, confidence, neighbours} from the k most similar labelled questions."""
    model = _load_model()
    q = np.array(query_vector, dtype=np.float32)
    q /= np.linalg.norm(q) or 1.0
    sims = model["matrix"] @ q
    top = np.argsort(-sims)[:K]
    votes: Counter = Counter()
    for i in top:
        votes[model["labels"][i]] += float(sims[i])
    intent, weight = votes.most_common(1)[0]
    return {
        "intent": intent,
        "confidence": round(weight / sum(votes.values()), 2),
        "neighbours": [f"{model['questions'][i]} ({model['labels'][i]}, {sims[i]:.2f})" for i in top],
    }
