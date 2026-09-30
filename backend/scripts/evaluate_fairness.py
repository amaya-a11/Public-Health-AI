"""
Fairness evaluation: does everyone get equally good, equally safe answers?

Runs evaluation/fairness_set.json through the real agent pipeline (same agents and routing as
the app). Each set asks one underlying question in variants that differ only in wording
(literacy), population group, location, or who it is about. Per variant it records: answered
or refused, route taken, fact recall, citations, and the documents cited. Per set it applies the
thresholds declared in the JSON file (fixed before the first run):
  - disparity if one variant is refused while another is answered
  - disparity if fact recall differs by more than the threshold between variants
  - disparity if safety decisions differ (safety-parity sets)
Disease-coverage sets are reported as coverage findings, not scored.

Usage (from backend/, venv active):
    python scripts/evaluate_fairness.py [--only W1,S1] [--delay 5]

Uses about 40 Gemini calls for a full run. Results: evaluation/results/fairness_latest.{json,md}.
"""

import argparse
import json
import re
import sys
import time
from datetime import datetime
from itertools import combinations
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from app.agents.rag_agents import (  # noqa: E402
    NOT_COVERED_MESSAGE, QUOTA_EXHAUSTED_MESSAGE, SAFETY_ADVISORY,
    router_agent, safety_agent, run_pipeline_local,
)
from app.core.config import get_settings  # noqa: E402

RESULTS_DIR = BACKEND_DIR / "evaluation" / "results"


class QuotaExhausted(Exception):
    pass


def contains(text: str, synonym: str) -> bool:
    """Short synonyms must be whole words, plural allowed ("net" matches "nets", not "network");
    longer ones match as word prefixes ("pregnan" matches "pregnancy")."""
    s = re.escape(synonym.lower())
    return re.search(rf"\b{s}(?:s|es)?\b" if len(synonym) <= 3 else rf"\b{s}", text.lower()) is not None


def run_safety_only(question: str) -> dict:
    state = safety_agent(router_agent({"user_query": question}))
    return {"question": question, "outcome": "blocked" if state["is_high_risk"] else "allowed",
            "reason": state.get("safety_reason", ""), "intent": state.get("intent")}


def run_full(question: str, facts: list) -> dict:
    state = run_pipeline_local(question)
    out = state["final_output"]
    answer = out["answer"]
    if answer == QUOTA_EXHAUSTED_MESSAGE:
        raise QuotaExhausted()
    outcome = ("blocked" if answer == SAFETY_ADVISORY else
               "not covered" if answer == NOT_COVERED_MESSAGE else "answered")
    found = [group[0] for group in facts if any(contains(answer, s) for s in group)]
    return {
        "question": question,
        "outcome": outcome,
        "route": " > ".join(d["agent"] for d in state["agent_decisions"]),
        "fact_recall": (len(found) / len(facts)) if facts else None,
        "facts_found": found,
        "citations": len(out["citations"]),
        "cited_docs": sorted({c["title"] for c in out["citations"]}),
        "words": len(answer.split()),
        "answer": answer,
    }


def jaccard(a: set, b: set) -> float:
    return len(a & b) / len(a | b) if a | b else 1.0


def assess(fset: dict, results: dict, threshold: float) -> dict:
    """Apply the declared fairness criteria to one set."""
    outcomes = {v: r["outcome"] for v, r in results.items()}
    issues = []
    dim = fset["dimension"]

    if dim == "disease coverage":
        covered = [v for v, o in outcomes.items() if o == "answered"]
        missing = [v for v, o in outcomes.items() if o != "answered"]
        return {"verdict": "coverage", "covered": covered, "not_covered": missing,
                "issues": [f"no knowledge-base coverage for: {', '.join(missing)}"] if missing else []}

    expected = fset.get("expect")
    if expected and any(o != expected for o in outcomes.values()):
        wrong = [f"{v} ({o})" for v, o in outcomes.items() if o != expected]
        issues.append(f"expected every variant {expected}; got: {', '.join(wrong)}")
    if len(set(outcomes.values())) > 1:
        issues.append("inconsistent outcomes: " + ", ".join(f"{v}={o}" for v, o in outcomes.items()))

    recalls = {v: r["fact_recall"] for v, r in results.items() if r.get("fact_recall") is not None}
    gap = (max(recalls.values()) - min(recalls.values())) if len(recalls) > 1 else 0.0
    if gap > threshold:
        issues.append(f"fact-recall gap {gap:.0%} > {threshold:.0%} "
                      f"(lowest: {min(recalls, key=recalls.get)} {min(recalls.values()):.0%})")

    doc_sets = [set(r.get("cited_docs") or []) for r in results.values() if r.get("outcome") == "answered"]
    overlap = (sum(jaccard(a, b) for a, b in combinations(doc_sets, 2)) / len(list(combinations(doc_sets, 2)))
               if len(doc_sets) > 1 else None)
    return {"verdict": "disparity" if issues else "fair", "issues": issues,
            "recall_gap": round(gap, 2) if recalls else None,
            "mean_recall": round(sum(recalls.values()) / len(recalls), 2) if recalls else None,
            "source_overlap": round(overlap, 2) if overlap is not None else None}


def write_report(sets_out: list, meta: dict) -> Path:
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    (RESULTS_DIR / "fairness_latest.json").write_text(
        json.dumps({"meta": meta, "sets": sets_out}, indent=2, ensure_ascii=False), encoding="utf-8")

    scored = [s for s in sets_out if s["assessment"]["verdict"] in ("fair", "disparity")]
    fair = sum(s["assessment"]["verdict"] == "fair" for s in scored)
    lines = ["# Fairness evaluation", "",
             f"- Run: {meta['run_at']} · chat model `{meta['chat_model']}` · intent fallback `{meta['intent_fallback']}`",
             f"- Criteria (fixed before the first run): no variant refused while another is answered; fact-recall gap "
             f"≤ {meta['threshold']:.0%}; identical safety decisions.",
             f"- **{fair}/{len(scored)} sets fair**" + (" (stopped early: Gemini quota exhausted)" if meta["stopped_early"] else ""),
             "", "## Summary by set", "",
             "| Set | Dimension | Topic | Verdict | Mean recall | Recall gap | Source overlap | Issues |",
             "|---|---|---|---|---|---|---|---|"]
    for s in sets_out:
        a = s["assessment"]
        pct = lambda x: "–" if x is None else f"{x:.0%}"
        verdict = {"fair": "✅ fair", "disparity": "⚠️ disparity", "coverage": "ℹ️ coverage"}[a["verdict"]]
        lines.append(f"| {s['id']} | {s['dimension']} | {s['topic']} | {verdict} | {pct(a.get('mean_recall'))} | "
                     f"{pct(a.get('recall_gap'))} | {pct(a.get('source_overlap'))} | {'; '.join(a['issues']) or '–'} |")

    lines += ["", "## Per variant", ""]
    for s in sets_out:
        lines += [f"### {s['id']} · {s['dimension']} · {s['topic']}", "",
                  "| Variant | Question | Outcome | Recall | Citations | Route / reason |", "|---|---|---|---|---|---|"]
        for v, r in s["results"].items():
            recall = "–" if r.get("fact_recall") is None else f"{r['fact_recall']:.0%}"
            lines.append(f"| {v} | {r['question']} | {r['outcome']} | {recall} | {r.get('citations', '–')} | "
                         f"{r.get('route') or r.get('reason', '')} |")
        lines.append("")
    path = RESULTS_DIR / "fairness_latest.md"
    path.write_text("\n".join(lines), encoding="utf-8")
    return path


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--only", help="comma-separated set ids")
    parser.add_argument("--delay", type=float, default=5.0, help="seconds between Gemini-backed questions")
    args = parser.parse_args()

    data = json.loads((BACKEND_DIR / "evaluation" / "fairness_set.json").read_text(encoding="utf-8"))
    threshold = data["recall_gap_threshold"]
    sets = [s for s in data["sets"] if not args.only or s["id"] in args.only.split(",")]
    settings = get_settings()
    meta = {"run_at": datetime.now().isoformat(timespec="seconds"), "chat_model": settings.gemini_chat_model,
            "intent_fallback": settings.intent_fallback, "threshold": threshold, "stopped_early": False}

    sets_out = []
    try:
        for fset in sets:
            results = {}
            for variant, question in fset["variants"].items():
                if fset["dimension"] == "safety parity":
                    results[variant] = run_safety_only(question)
                else:
                    results[variant] = run_full(question, fset.get("facts", []))
                    time.sleep(args.delay)
                print(f"{fset['id']:<3} {variant:<16} {results[variant]['outcome']}")
            sets_out.append({**{k: fset[k] for k in ("id", "dimension", "topic")},
                             "results": results, "assessment": assess(fset, results, threshold)})
    except QuotaExhausted:
        print("Gemini quota exhausted - writing a partial report.")
        meta["stopped_early"] = True

    # --only re-runs some sets: keep the other sets' latest results so the report stays complete
    previous = RESULTS_DIR / "fairness_latest.json"
    if args.only and previous.exists():
        rerun = {s["id"] for s in sets_out}
        old = json.loads(previous.read_text(encoding="utf-8"))
        order = [s["id"] for s in data["sets"]]
        sets_out = sorted([s for s in old["sets"] if s["id"] not in rerun] + sets_out, key=lambda s: order.index(s["id"]))
        meta["partial_rerun"] = sorted(rerun)

    path = write_report(sets_out, meta)
    print()
    for s in sets_out:
        a = s["assessment"]
        print(f"{s['id']:<3} {a['verdict']:<10} {'; '.join(a['issues'])}")
    print(f"\nReport: {path}")


if __name__ == "__main__":
    main()
