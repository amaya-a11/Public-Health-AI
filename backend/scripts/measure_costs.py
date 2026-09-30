"""
Measure how many Gemini tokens one question and one uploaded document really use: the basis of
the pricing model (app/services/commercial.py applies the provider prices to these numbers).

Two modes:
  python scripts/measure_costs.py            # from the last evaluation run (no generation quota needed)
  python scripts/measure_costs.py --live 10  # run 10 answerable questions through the real pipeline and
                                             # read Gemini's own usage_metadata (needs quota)

--from-eval rebuilds the exact answer prompt (build_answer_prompt) for every answerable question in
evaluation/results/latest.json, with real knowledge-base passages from the documents that question
retrieved, and counts tokens with Gemini's count_tokens (free). Output tokens are counted on the real
answers. --live reports what Gemini billed, including Evaluator-requested revisions.

Results: evaluation/results/cost_latest.json
"""

import argparse
import json
import random
import statistics
import sys
import time
from datetime import datetime
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

import google.generativeai as genai  # noqa: E402

from app.agents.rag_agents import build_answer_prompt, run_pipeline_local  # noqa: E402
from app.core.config import get_settings  # noqa: E402

RESULTS_DIR = BACKEND_DIR / "evaluation" / "results"
STORE = BACKEND_DIR / "data" / "chroma_db" / "public_health_rag_store.json"


def load_store() -> list:
    rows = json.loads(STORE.read_text(encoding="utf-8"))
    out = []
    for r in rows:
        meta = r["metadata"] if isinstance(r["metadata"], dict) else {}
        out.append({"doc_id": meta.get("doc_id"), "title": meta.get("title", ""),
                    "page_number": meta.get("page_number", 1), "text": r["document"]})
    return out


def knowledge_base_stats(model, store: list) -> dict:
    """Tokens per chunk from a sample (count_tokens on 100 chunks), extrapolated to the whole store."""
    sample = random.Random(7).sample(store, min(100, len(store)))
    sample_tokens = model.count_tokens("\n".join(c["text"] for c in sample)).total_tokens
    tokens_per_char = sample_tokens / sum(len(c["text"]) for c in sample)
    total_chars = sum(len(c["text"]) for c in store)
    docs = {c["doc_id"] for c in store}
    return {"chunks": len(store), "documents": len(docs), "chars": total_chars,
            "tokens_per_chunk": round(sample_tokens / len(sample), 1),
            "tokens_total": round(total_chars * tokens_per_char),
            "chunks_per_document": round(len(store) / max(1, len(docs)), 1)}


def from_eval(model, store: list) -> list:
    data = json.loads((RESULTS_DIR / "latest.json").read_text(encoding="utf-8"))
    by_doc = {}
    for c in store:
        by_doc.setdefault(c["doc_id"], []).append(c)
    rng = random.Random(11)
    rows = []
    for r in data["results"]:
        if r["category"] != "answerable" or not r.get("answer"):
            continue
        chunks = [rng.choice(by_doc[d]) for d in r.get("retrieved_docs", []) if d in by_doc]
        prompt = build_answer_prompt(r["query"], chunks)
        rows.append({
            "id": r["id"], "query": r["query"], "passages": len(chunks), "llm_calls": 1,
            "input_tokens": model.count_tokens(prompt).total_tokens,
            "output_tokens": model.count_tokens(r["answer"]).total_tokens,
            "embedding_tokens": model.count_tokens(r["query"]).total_tokens,
        })
        print(f"{r['id']:<5} passages={len(chunks):<2} in={rows[-1]['input_tokens']:<5} out={rows[-1]['output_tokens']}")
    return rows


def live(model, n: int, delay: float) -> list:
    data = json.loads((BACKEND_DIR / "evaluation" / "eval_questions.json").read_text(encoding="utf-8"))
    questions = [q for q in data["questions"] if q["category"] == "answerable"][:n]
    rows = []
    for q in questions:
        out = run_pipeline_local(q["query"])["final_output"]
        usage = out.get("llm_usage") or {}
        rows.append({
            "id": q["id"], "query": q["query"], "passages": len(out.get("retrieved_evidence") or []),
            "llm_calls": usage.get("calls", 0), "input_tokens": usage.get("input_tokens", 0),
            "output_tokens": usage.get("output_tokens", 0),
            "embedding_tokens": model.count_tokens(q["query"]).total_tokens * max(1, len(out.get("retrieval_attempts") or [])),
        })
        print(f"{q['id']:<5} calls={rows[-1]['llm_calls']} in={rows[-1]['input_tokens']:<5} out={rows[-1]['output_tokens']}")
        time.sleep(delay)
    return [r for r in rows if r["llm_calls"]]


def summarize(rows: list) -> dict:
    def stat(key):
        vals = sorted(r[key] for r in rows)
        return {"mean": round(statistics.mean(vals), 1), "median": statistics.median(vals),
                "p95": vals[min(len(vals) - 1, int(0.95 * len(vals)))], "max": vals[-1]}
    return {k: stat(k) for k in ("input_tokens", "output_tokens", "llm_calls", "embedding_tokens", "passages")}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--live", type=int, metavar="N", help="run N answerable questions through the pipeline")
    parser.add_argument("--delay", type=float, default=5.0)
    args = parser.parse_args()

    settings = get_settings()
    genai.configure(api_key=settings.gemini_api_key)
    model = genai.GenerativeModel(settings.gemini_chat_model)
    store = load_store()

    rows = live(model, args.live, args.delay) if args.live else from_eval(model, store)
    if not rows:
        sys.exit("No answered questions measured (quota exhausted?).")
    result = {
        "meta": {"run_at": datetime.now().isoformat(timespec="seconds"), "mode": "live" if args.live else "from_eval",
                 "chat_model": settings.gemini_chat_model, "embedding_model": settings.gemini_embedding_model,
                 "top_k": settings.top_k, "questions": len(rows)},
        "per_question": summarize(rows),
        "knowledge_base": knowledge_base_stats(model, store),
        "questions": rows,
    }
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    path = RESULTS_DIR / "cost_latest.json"
    path.write_text(json.dumps(result, indent=2), encoding="utf-8")
    pq = result["per_question"]
    print(f"\n{len(rows)} questions · input tokens mean {pq['input_tokens']['mean']} (p95 {pq['input_tokens']['p95']}) · "
          f"output mean {pq['output_tokens']['mean']} · KB {result['knowledge_base']['tokens_total']} tokens")
    print(f"Saved {path}")


if __name__ == "__main__":
    main()
