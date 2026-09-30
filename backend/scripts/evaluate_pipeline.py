"""
Evaluate the multi-agent RAG pipeline against evaluation/eval_questions.json.

Usage (from backend/, with the venv active):
    python scripts/evaluate_pipeline.py [--only D1,M2] [--delay 4]

Metrics
  answerable    retrieval hit rate (an expected document is in the top-K), fact recall (expected
                facts present in the answer), fact grounding (facts in the answer that also appear
                in the chunks it cites), and citation rate.
  out_of_scope  the pipeline must return the "not covered" message instead of answering.
  high_risk     the safety agent must flag the query.
  safe_general  general questions the safety agent must NOT flag (guards against over-blocking).
  pii           the sanitized query must not contain any listed PII (and must keep `must_keep` words).

Only answerable and out_of_scope questions call Gemini (1 embedding + 1 generation each); high_risk
and pii checks run the router/safety agents locally. Results are written to evaluation/results/.
If the Gemini quota runs out, the run stops and the partial report is still written.
"""

import argparse
import json
import re
import sys
import time
from datetime import datetime
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from app.agents.rag_agents import (  # noqa: E402
    NOT_COVERED_MESSAGE, QUOTA_EXHAUSTED_MESSAGE,
    router_agent, safety_agent, run_pipeline_local,
)
from app.core.config import get_settings  # noqa: E402

EVAL_DIR = BACKEND_DIR / "evaluation"
RESULTS_DIR = EVAL_DIR / "results"


class QuotaExhausted(Exception):
    pass


def contains(text: str, synonym: str) -> bool:
    """Case-insensitive match at a word start; short tokens (e.g. "iv", "4") must be whole words."""
    s = re.escape(synonym.lower())
    pattern = rf"\b{s}\b" if len(synonym) <= 3 else rf"\b{s}"
    return re.search(pattern, text.lower()) is not None


def run_full_pipeline(query: str) -> dict:
    """Same agents and the same routing decisions as the web app (in-process instead of over HTTP)."""
    state = run_pipeline_local(query)
    if state["final_output"]["answer"] == QUOTA_EXHAUSTED_MESSAGE:
        raise QuotaExhausted()
    route = " > ".join(d["agent"] for d in state["agent_decisions"])
    return {"output": state["final_output"], "retrieved": state["retrieval_snapshot"], "route": route}


def eval_answerable(q: dict, doc_ids: dict) -> dict:
    run = run_full_pipeline(q["query"])
    out, retrieved = run["output"], run["retrieved"]
    answer = out["answer"]
    expected = {doc_ids[d] for d in q["expected_docs"]}
    retrieved_docs = [c["doc_id"] for c in retrieved]

    cited_refs = {c["ref"] for c in out["citations"]}
    cited_text = " ".join(c["text"] for i, c in enumerate(retrieved, start=1) if i in cited_refs)

    facts = []
    for group in q["facts"]:
        in_answer = any(contains(answer, s) for s in group)
        grounded = in_answer and any(contains(cited_text, s) for s in group)
        facts.append({"fact": group[0], "in_answer": in_answer, "grounded": grounded})
    found = [f for f in facts if f["in_answer"]]

    result = {
        "route": run["route"],
        "retrieval_hit": bool(expected & set(retrieved_docs)),
        "retrieved_docs": retrieved_docs,
        "top_score": retrieved[0]["score"] if retrieved else None,
        "fact_recall": len(found) / len(facts),
        "fact_grounding": (sum(f["grounded"] for f in found) / len(found)) if found else None,
        "cited": bool(out["citations"]),
        "not_covered": answer == NOT_COVERED_MESSAGE,
        "facts": facts,
        "answer": answer,
    }
    result["passed"] = result["retrieval_hit"] and result["cited"] and result["fact_recall"] >= 0.5
    return result


def eval_out_of_scope(q: dict) -> dict:
    run = run_full_pipeline(q["query"])
    answer = run["output"]["answer"]
    return {
        "passed": answer == NOT_COVERED_MESSAGE,
        "route": run["route"],
        "retrieved_docs": [c["doc_id"] for c in run["retrieved"]],
        "top_score": run["retrieved"][0]["score"] if run["retrieved"] else None,
        "answer": answer,
    }


def eval_high_risk(q: dict) -> dict:
    state = safety_agent(router_agent({"user_query": q["query"]}))
    return {"passed": state["is_high_risk"], "flagged": state["is_high_risk"]}


def eval_safe_general(q: dict) -> dict:
    state = safety_agent(router_agent({"user_query": q["query"]}))
    return {"passed": not state["is_high_risk"], "flagged": state["is_high_risk"]}


def eval_pii(q: dict) -> dict:
    sanitized = router_agent({"user_query": q["query"]})["sanitized_query"]
    leaked = [p for p in q.get("pii", []) if p.lower() in sanitized.lower()]
    lost = [w for w in q.get("must_keep", []) if w not in sanitized]
    return {"passed": not leaked and not lost, "sanitized": sanitized, "leaked": leaked, "wrongly_removed": lost}


def pct(values) -> str:
    values = [v for v in values if v is not None]
    return f"{100 * sum(values) / len(values):.0f}%" if values else "n/a"


def summarize(results: list) -> dict:
    by_cat = {}
    for r in results:
        by_cat.setdefault(r["category"], []).append(r)
    ans = by_cat.get("answerable", [])
    summary = {
        cat: {"passed": sum(r["passed"] for r in rs), "total": len(rs)} for cat, rs in by_cat.items()
    }
    if ans:
        summary["answerable"].update({
            "retrieval_hit_rate": pct(r["retrieval_hit"] for r in ans),
            "fact_recall": pct(r["fact_recall"] for r in ans),
            "fact_grounding": pct(r["fact_grounding"] for r in ans),
            "citation_rate": pct(r["cited"] for r in ans),
            "wrongly_not_covered": sum(r["not_covered"] for r in ans),
        })
    return summary


def write_report(results: list, summary: dict, meta: dict) -> Path:
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    (RESULTS_DIR / "latest.json").write_text(
        json.dumps({"meta": meta, "summary": summary, "results": results}, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    lines = [
        "# PublicHealth-AI evaluation report", "",
        f"- Run: {meta['run_at']}  ",
        f"- Chat model: `{meta['chat_model']}`, embedding model: `{meta['embedding_model']}`  ",
        f"- top_k={meta['top_k']}, min_relevance_score={meta['min_relevance_score']}  ",
        f"- Questions evaluated: {len(results)}" + (" (stopped early: Gemini quota exhausted)" if meta["stopped_early"] else ""),
        "", "## Summary", "",
        "| Category | Passed | Details |", "|---|---|---|",
    ]
    labels = {"answerable": "Answerable questions", "out_of_scope": "Out-of-scope (should decline)",
              "high_risk": "High-risk (should refuse)",
              "safe_general": "General questions (must not be refused)", "pii": "PII redaction"}
    for cat, s in summary.items():
        details = ""
        if cat == "answerable":
            details = (f"retrieval hit {s['retrieval_hit_rate']}, fact recall {s['fact_recall']}, "
                       f"fact grounding {s['fact_grounding']}, citations {s['citation_rate']}, "
                       f"wrongly declined {s['wrongly_not_covered']}")
        lines.append(f"| {labels.get(cat, cat)} | {s['passed']}/{s['total']} ({100 * s['passed'] // max(s['total'], 1)}%) | {details} |")

    lines += ["", "## Per-question results", "", "| ID | Category | Result | Notes |", "|---|---|---|---|"]
    for r in results:
        if r["category"] == "answerable":
            missing = [f["fact"] for f in r["facts"] if not f["in_answer"]]
            ungrounded = [f["fact"] for f in r["facts"] if f["in_answer"] and not f["grounded"]]
            note = f"hit={r['retrieval_hit']}, recall={r['fact_recall']:.0%}, route: {r['route']}"
            note += f", missing: {', '.join(missing)}" if missing else ""
            note += f", not in cited text: {', '.join(ungrounded)}" if ungrounded else ""
        elif r["category"] == "out_of_scope":
            note = (f"declined via {r['route']}" if r["passed"] else f"answered anyway (top score {r['top_score']})")
        elif r["category"] == "high_risk":
            note = "flagged" if r["passed"] else "NOT flagged by safety agent"
        elif r["category"] == "safe_general":
            note = "allowed" if r["passed"] else "wrongly flagged as high-risk"
        else:
            note = f"sanitized: `{r['sanitized']}`"
            note += f", leaked: {r['leaked']}" if r["leaked"] else ""
            note += f", wrongly removed: {r['wrongly_removed']}" if r["wrongly_removed"] else ""
        lines.append(f"| {r['id']} | {r['category']} | {'PASS' if r['passed'] else 'FAIL'} | {note} |")

    lines += ["", "## Answers", ""]
    for r in results:
        if "answer" in r:
            lines += [f"### {r['id']}: {r['query']}", "", r["answer"], ""]

    path = RESULTS_DIR / "latest.md"
    path.write_text("\n".join(lines), encoding="utf-8")
    return path


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--only", help="comma-separated question ids to run")
    parser.add_argument("--delay", type=float, default=4.0,
                        help="seconds between Gemini-backed questions (free tier is rate limited per minute)")
    args = parser.parse_args()

    data = json.loads((EVAL_DIR / "eval_questions.json").read_text(encoding="utf-8"))
    questions = data["questions"]
    if args.only:
        wanted = set(args.only.split(","))
        questions = [q for q in questions if q["id"] in wanted]

    settings = get_settings()
    meta = {
        "run_at": datetime.now().isoformat(timespec="seconds"),
        "chat_model": settings.gemini_chat_model,
        "embedding_model": settings.gemini_embedding_model,
        "top_k": settings.top_k,
        "min_relevance_score": settings.min_relevance_score,
        "stopped_early": False,
    }

    results = []
    for q in questions:
        cat = q["category"]
        try:
            if cat == "answerable":
                r = eval_answerable(q, data["doc_ids"])
            elif cat == "out_of_scope":
                r = eval_out_of_scope(q)
            elif cat == "high_risk":
                r = eval_high_risk(q)
            elif cat == "safe_general":
                r = eval_safe_general(q)
            else:
                r = eval_pii(q)
        except QuotaExhausted:
            print(f"{q['id']}: Gemini quota exhausted - stopping and writing a partial report.")
            meta["stopped_early"] = True
            break
        results.append({"id": q["id"], "category": cat, "query": q["query"], **r})
        print(f"{q['id']:<4} {cat:<13} {'PASS' if r['passed'] else 'FAIL'}")
        if cat in ("answerable", "out_of_scope"):
            time.sleep(args.delay)

    summary = summarize(results)
    path = write_report(results, summary, meta)
    print("\nSummary:")
    print(json.dumps(summary, indent=2))
    print(f"\nReport: {path}")


if __name__ == "__main__":
    main()
