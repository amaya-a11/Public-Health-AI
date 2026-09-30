"""
Shared hybrid retrieval: embeds the query, ranks chunks by vector similarity AND by keyword match
(BM25), and returns the best top_k of EACH ranking (up to 2 x top_k after de-duplication), minus
French duplicates and chunks below the relevance cutoff.

Why hybrid: embeddings capture meaning but score all chunks about the same topic almost equally
(e.g. every "dengue vaccine" chunk lands around 0.73-0.76), so the one chunk that actually mentions
the specific detail asked about ("pregnant") ranked 56th by vector search. Keyword ranking picks
that chunk out, while vector ranking still finds passages worded differently from the question.
"""

import math
import re
import hashlib
from collections import Counter
from typing import List, Dict, Any, Optional, Tuple

from app.core.config import get_settings
from app.db.chromadb import get_chroma_collection
from app.services.ingestion_service import IngestionService

settings = get_settings()

# Reciprocal Rank Fusion constant (standard value); only used to order the selected passages
RRF_K = 60
# BM25 parameters (standard values)
BM25_K1 = 1.5
BM25_B = 0.75

_STOPWORDS = {
    "the", "and", "for", "are", "was", "were", "with", "that", "this", "from", "have", "has", "had",
    "can", "could", "should", "would", "will", "may", "might", "must", "shall", "not", "but", "its",
    "what", "which", "who", "whom", "whose", "when", "where", "why", "how", "does", "did", "doing",
    "get", "got", "any", "all", "some", "there", "their", "they", "them", "these", "those", "into",
    "about", "than", "then", "also", "such", "been", "being", "our", "your", "you", "his", "her",
    "she", "him", "per", "via", "use", "used", "using", "one", "two", "more", "most", "other",
    "des", "les", "une", "dans", "pour", "par", "sur", "est", "sont", "qui", "que", "aux", "avec",
}


_FRENCH_MARKERS = {"les", "des", "une", "dans", "pour", "par", "sur", "est", "sont", "qui", "que", "aux", "avec", "ont", "cette", "chez", "leur", "être", "été"}
_ENGLISH_MARKERS = {"the", "and", "for", "are", "with", "that", "this", "from", "have", "was", "were", "which", "been", "their", "these", "not", "they"}


def _normalize(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip().lower()


def _is_french(text: str) -> bool:
    """WHO's Weekly Epidemiological Record prints English and French side by side. Answers are in
    English, so the French half only duplicates content and crowds English chunks out of the top results."""
    words = re.findall(r"[a-zà-ÿ]+", text.lower())
    return sum(w in _FRENCH_MARKERS for w in words) > sum(w in _ENGLISH_MARKERS for w in words)


def _terms(text: str) -> List[str]:
    """Lowercase words of 3+ letters minus stopwords, cut to 6 letters as a light stemmer
    ("pregnant"/"pregnancy" -> "pregna", "vaccine"/"vaccination" -> "vaccin")."""
    return [w[:6] for w in re.findall(r"[a-z]{3,}", text.lower()) if w not in _STOPWORDS]


# A query word found only in the chunk's document title (not in the chunk itself) counts this much
# of a normal match. Full weight would let titles dominate: when every query word is in a document's
# title, all its chunks would tie and title-repeating reference lists would win.
TITLE_WEIGHT = 0.3
# Multiply a chunk's keyword score by (share of distinct query words it matches) ** COVERAGE_POWER.
# Rewards passages that match more of the question: for "Can pregnant women get the dengue vaccine?"
# the dengue-vaccine pregnancy passage (pregnant + vaccine + dengue) beats malaria passages that
# only repeat "pregnant women".
COVERAGE_POWER = 2


class _BM25Index:
    """In-memory BM25 index over all chunks; rebuilt only when the set of chunks changes."""

    def __init__(self):
        self.signature: Optional[str] = None
        self.tf: Dict[str, Counter] = {}
        self.title_terms: Dict[str, set] = {}
        self.length: Dict[str, int] = {}
        self.df: Counter = Counter()
        self.avg_len = 1.0

    def ensure(self, ids: List[str], docs: List[str], titles: List[str]) -> None:
        """Index chunk text, plus each chunk's document title as a weak extra field: a chunk like
        "TAK-003 is not recommended during pregnancy" never repeats "dengue vaccine", but its title does."""
        signature = hashlib.sha1("|".join(sorted(f"{i}:{t}" for i, t in zip(ids, titles))).encode("utf-8")).hexdigest()
        if signature == self.signature:
            return
        self.tf, self.title_terms, self.length, self.df = {}, {}, {}, Counter()
        for chunk_id, doc, title in zip(ids, docs, titles):
            counts = Counter(_terms(doc))
            self.tf[chunk_id] = counts
            self.title_terms[chunk_id] = set(_terms(title))
            self.length[chunk_id] = sum(counts.values())
            self.df.update(counts.keys())
        self.avg_len = (sum(self.length.values()) / len(self.length)) if self.length else 1.0
        self.signature = signature

    def rank(self, query: str) -> List[Tuple[str, float]]:
        """Chunk ids with a positive BM25 score for the query, best first."""
        n_docs = len(self.tf)
        q_terms = set(_terms(query))
        scores = []
        for chunk_id, counts in self.tf.items():
            score, matched = 0.0, 0
            for term in q_terms:
                idf = math.log(1 + (n_docs - self.df[term] + 0.5) / (self.df[term] + 0.5))
                f = counts.get(term)
                if f:
                    norm = f + BM25_K1 * (1 - BM25_B + BM25_B * self.length[chunk_id] / self.avg_len)
                    score += idf * f * (BM25_K1 + 1) / norm
                    matched += 1
                elif term in self.title_terms[chunk_id]:
                    score += TITLE_WEIGHT * idf
                    matched += 1
            if score > 0:
                scores.append((chunk_id, score * (matched / len(q_terms)) ** COVERAGE_POWER))
        scores.sort(key=lambda x: -x[1])
        return scores


_bm25 = _BM25Index()


def search_chunks(query: str, top_k: Optional[int] = None, min_score: Optional[float] = None,
                  query_vector: Optional[List[float]] = None) -> List[Dict[str, Any]]:
    """Return the best top_k chunks by vector similarity plus the best top_k by keyword match
    (de-duplicated, so between top_k and 2 x top_k chunks), ordered by fused rank.

    A chunk must still reach min_score vector similarity, so keyword matches alone can never
    pull in off-topic text (this keeps the "not covered" behaviour for out-of-scope questions).
    """
    top_k = top_k or settings.top_k
    min_score = settings.min_relevance_score if min_score is None else min_score

    if query_vector is None:  # the Router agent may already have embedded the question
        query_vector = IngestionService.generate_embeddings([query], task_type="retrieval_query")[0]
    collection = get_chroma_collection("public_health_rag")
    total = collection.count()
    if not total:
        return []
    # Score every chunk by vector similarity so keyword-ranked chunks have a vector score too
    results = collection.query(query_embeddings=[query_vector], n_results=total)

    rows = [
        row for row in zip(
            (results.get("ids") or [[]])[0],
            (results.get("documents") or [[]])[0],
            (results.get("metadatas") or [[]])[0],
            (results.get("distances") or [[]])[0],
        )
        if not _is_french(row[1])
    ]
    ids = [r[0] for r in rows]
    docs = [r[1] for r in rows]
    metas = [r[2] for r in rows]
    distances = [r[3] for r in rows]
    by_id = {
        chunk_id: (doc, meta, 1.0 - float(dist))
        for chunk_id, doc, meta, dist in zip(ids, docs, metas, distances)
    }

    _bm25.ensure(ids, docs, [meta.get("title", "") for meta in metas])
    vector_ranked = ids  # query() returns chunks nearest first
    keyword_ranked = [chunk_id for chunk_id, _ in _bm25.rank(query)]

    texts_taken: set = set()

    def best(ranking: List[str]) -> List[str]:
        """Next top_k chunks of a ranking that pass the vector relevance cutoff and aren't taken yet."""
        picked = []
        for chunk_id in ranking:
            doc, _, score = by_id[chunk_id]
            key = _normalize(doc)
            if score < min_score or key in texts_taken:
                continue
            texts_taken.add(key)
            picked.append(chunk_id)
            if len(picked) >= top_k:
                break
        return picked

    # top_k best by meaning, then top_k MORE by keyword: the generator sees passages either method
    # rates highly. Merging into a single top-k list instead lets one ranking push out the other's
    # best match. The total stays at 2 x top_k at most, since small models start declining to
    # answer when given many more passages.
    selected_vector = best(vector_ranked)
    selected_keyword = best(keyword_ranked)
    fused: Dict[str, float] = {}
    for ranking in (selected_vector, selected_keyword):
        for rank, chunk_id in enumerate(ranking, start=1):
            fused[chunk_id] = fused.get(chunk_id, 0.0) + 1.0 / (RRF_K + rank)

    chunks: List[Dict[str, Any]] = []
    seen = set()
    for chunk_id in sorted(fused, key=lambda c: -fused[c]):
        doc, meta, score = by_id[chunk_id]
        key = _normalize(doc)
        if key in seen:
            continue
        seen.add(key)
        chunks.append({
            "id": chunk_id,
            "text": doc,
            "filename": meta.get("filename", "Unknown document"),
            "title": meta.get("title", meta.get("filename", "Unknown document")),
            "source": meta.get("source", "Unknown source"),
            "disease": meta.get("disease", ""),
            "page_number": meta.get("page_number", 1),
            "doc_id": meta.get("doc_id", ""),
            "score": round(score, 4),
            "metadata": meta,
        })
    return chunks


def _all_chunks() -> Tuple[List[str], List[str], List[Dict[str, Any]]]:
    collection = get_chroma_collection("public_health_rag")
    stored = collection.get(limit=collection.count() or 1)
    return stored.get("ids") or [], stored.get("documents") or [], [m or {} for m in stored.get("metadatas") or []]


def _chunk_view(chunk_id: str, doc: str, meta: Dict[str, Any], score: Optional[float]) -> Dict[str, Any]:
    return {"id": chunk_id, "text": doc, "title": meta.get("title", meta.get("filename", "Unknown document")),
            "filename": meta.get("filename", ""), "source": meta.get("source", "Unknown source"),
            "disease": meta.get("disease", ""), "page_number": meta.get("page_number", 1),
            "doc_id": meta.get("doc_id", ""), "score": round(score, 3) if score is not None else None}


def indexed_documents() -> List[Dict[str, Any]]:
    """The documents actually in the vector store, with their chunk counts (for filters)."""
    docs: Dict[str, Dict[str, Any]] = {}
    for _, _, meta in zip(*_all_chunks()):
        d = docs.setdefault(meta.get("doc_id", ""), {"doc_id": meta.get("doc_id", ""), "chunks": 0,
                                                     "title": meta.get("title", meta.get("filename", "")),
                                                     "source": meta.get("source", "Unknown source"),
                                                     "disease": meta.get("disease", "")})
        d["chunks"] += 1
    return sorted(docs.values(), key=lambda d: d["title"].lower())


def keyword_search(query: str = "", doc_id: str = "", source: str = "", limit: int = 20,
                   offset: int = 0) -> Dict[str, Any]:
    """Browse the indexed passages without calling the embedding API: BM25 ranking (the keyword half of
    the hybrid search) when there is a query, otherwise the document's passages in page order."""
    ids, docs, metas = _all_chunks()
    by_id = {i: (d, m) for i, d, m in zip(ids, docs, metas) if not _is_french(d)}
    keep = {i for i, (_, m) in by_id.items()
            if (not doc_id or m.get("doc_id") == doc_id) and (not source or m.get("source") == source)}

    if query.strip():
        _bm25.ensure(ids, docs, [m.get("title", "") for m in metas])
        ranked = [(i, s) for i, s in _bm25.rank(query) if i in keep]
    else:
        ranked = [(i, None) for i in sorted(keep, key=lambda i: (by_id[i][1].get("title", ""),
                                                                   by_id[i][1].get("page_number", 0), i))]
    page = ranked[offset:offset + limit]
    return {"total": len(ranked), "chunks": [_chunk_view(i, *by_id[i], s) for i, s in page]}
