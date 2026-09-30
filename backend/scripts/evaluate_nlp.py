"""
Measure the NER and intent classifier against evaluation/nlp_test_set.json (no API calls).

Usage (from backend/, venv active):
    python scripts/evaluate_nlp.py            # summary + mistakes
    python scripts/evaluate_nlp.py --all      # also print every question's prediction
    python scripts/evaluate_nlp.py --holdout  # the held-out set (never used for tuning)
    python scripts/evaluate_nlp.py --holdout --hybrid   # intent as the Router agent does it (rules + fallback)

--hybrid uses the INTENT_FALLBACK setting (embedding k-NN or LLM). Only meaningful with --holdout:
the k-NN learns from nlp_test_set.json, so scoring it on that same set would be inflated.

Reports intent accuracy (overall and per intent) and entity precision / recall / F1 per label,
comparing normalised names. Results are written to evaluation/results/nlp_latest.md.
"""

import argparse
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from app.nlp.entities import extract_entities, group_entities  # noqa: E402
from app.nlp.intents import classify_intent  # noqa: E402
from app.core.config import get_settings  # noqa: E402


def f1(p: float, r: float) -> float:
    return 2 * p * r / (p + r) if p + r else 0.0


def main(show_all: bool, holdout: bool, hybrid: bool) -> None:
    set_name = "nlp_holdout_set" if holdout else "nlp_test_set"
    data = json.loads((BACKEND_DIR / "evaluation" / f"{set_name}.json").read_text(encoding="utf-8"))
    questions = data["questions"]

    intent_total, intent_right = Counter(), Counter()
    tp, fp, fn = Counter(), Counter(), Counter()
    mistakes = []
    method_counts = Counter()

    for item in questions:
        entities = extract_entities(item["q"])
        predicted = group_entities(entities)
        if hybrid:
            from app.agents.rag_agents import _classify_intent
            routed = _classify_intent(item["q"], entities, {})
            intent = {"intent": routed["intent"], "confidence": routed["intent_confidence"] or 0.0, "cues": routed["intent_method"]}
            method_counts[routed["intent_method"]] += 1
        else:
            intent = classify_intent(item["q"], entities)

        intent_total[item["intent"]] += 1
        if intent["intent"] == item["intent"]:
            intent_right[item["intent"]] += 1
        else:
            mistakes.append(f"INTENT  {item['q']!r}: expected {item['intent']}, got {intent['intent']} (cues: {intent['cues']})")

        for label in set(item["entities"]) | set(predicted):
            want, got = set(item["entities"].get(label, [])), set(predicted.get(label, []))
            tp[label] += len(want & got)
            fp[label] += len(got - want)
            fn[label] += len(want - got)
            if want != got:
                mistakes.append(f"ENTITY  {item['q']!r}: {label} expected {sorted(want)}, got {sorted(got)}")
        if show_all:
            print(f"{intent['intent']:<24} {intent['confidence']:.2f}  {predicted}  <- {item['q']}")

    n = len(questions)
    acc = sum(intent_right.values()) / n
    all_tp, all_fp, all_fn = sum(tp.values()), sum(fp.values()), sum(fn.values())
    micro_p = all_tp / (all_tp + all_fp) if all_tp + all_fp else 0.0
    micro_r = all_tp / (all_tp + all_fn) if all_tp + all_fn else 0.0

    mode = f"hybrid: rules + {get_settings().intent_fallback} fallback" if hybrid else "rules only"
    lines = [f"# NLP evaluation (NER + intent): {set_name}", "", f"- Intent method: {mode}"
             + (f" (decided by: {dict(method_counts)})" if hybrid else ""), f"- Questions: {n}", f"- Intent accuracy: **{acc:.0%}** ({sum(intent_right.values())}/{n})",
             f"- Entity micro precision / recall / F1: **{micro_p:.0%} / {micro_r:.0%} / {f1(micro_p, micro_r):.0%}**", "",
             "## Intent accuracy per intent", "", "| Intent | Correct | Accuracy |", "|---|---|---|"]
    for intent in sorted(intent_total):
        lines.append(f"| {intent} | {intent_right[intent]}/{intent_total[intent]} | {intent_right[intent] / intent_total[intent]:.0%} |")
    lines += ["", "## Entities per label", "", "| Label | Precision | Recall | F1 | Support |", "|---|---|---|---|---|"]
    for label in sorted(set(tp) | set(fp) | set(fn)):
        p = tp[label] / (tp[label] + fp[label]) if tp[label] + fp[label] else 0.0
        r = tp[label] / (tp[label] + fn[label]) if tp[label] + fn[label] else 0.0
        lines.append(f"| {label} | {p:.0%} | {r:.0%} | {f1(p, r):.0%} | {tp[label] + fn[label]} |")
    lines += ["", "## Mistakes", ""] + ([f"- {m}" for m in mistakes] or ["- none"])

    report = "\n".join(lines)
    out = BACKEND_DIR / "evaluation" / "results" / (f"nlp_{'holdout' if holdout else 'test'}_{'hybrid' if hybrid else 'rules'}.md")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(report, encoding="utf-8")
    out.with_suffix(".json").write_text(json.dumps({
        "set": set_name, "method": mode, "questions": n, "intent_accuracy": round(acc, 3),
        "entity_precision": round(micro_p, 3), "entity_recall": round(micro_r, 3),
        "entity_f1": round(f1(micro_p, micro_r), 3),
    }, indent=2), encoding="utf-8")
    print(report)
    print(f"\nReport: {out}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--all", action="store_true", help="print every prediction")
    parser.add_argument("--holdout", action="store_true", help="evaluate the held-out set")
    parser.add_argument("--hybrid", action="store_true", help="intent as the Router agent classifies it")
    args = parser.parse_args()
    main(args.all, args.holdout, args.hybrid)
