"""
Intent classification for public-health questions.

Method: weighted cue scoring. Each intent has cue patterns with weights (a strong cue such as
"warning signs" outweighs a weak one such as "what is"); entities found by NER add evidence too
(a TEST entity supports DIAGNOSIS, a VACCINE entity supports VACCINATION). The intent with the
highest score wins; confidence is its share of all scores; the matched cues are returned so every
decision can be explained. Accuracy is measured in scripts/evaluate_nlp.py.
"""

import re
from typing import Dict, List, Tuple

INTENT_DESCRIPTIONS = {
    "SYMPTOMS": "What the illness feels like / how it presents",
    "WARNING_SIGNS": "Danger signs that need urgent care",
    "TRANSMISSION": "How the disease spreads",
    "PREVENTION": "How to avoid infection or control spread",
    "VACCINATION": "Vaccines: availability, eligibility, schedule",
    "TREATMENT": "How the disease is treated or managed",
    "DIAGNOSIS": "How the disease is tested for and confirmed",
    "EPIDEMIOLOGY": "Cases, deaths, where it occurs, targets and trends",
    "RISK_COMMUNICATION": "Communicating risk and engaging the public in emergencies",
    "DISEASE_INFORMATION": "General facts: what it is, causes, phases",
    "PERSONAL_MEDICAL_ADVICE": "Personal dosing or self-diagnosis (answered only with a safety advisory)",
}

# intent -> [(pattern, weight)]
CUES: Dict[str, List[Tuple[str, float]]] = {
    "PERSONAL_MEDICAL_ADVICE": [
        (r"\bdiagnose (me|my)\b", 4), (r"\b(do|did|could|might) i have\b", 4), (r"\bam i (infected|sick|positive)\b", 4),
        (r"\bi think i (have|got|caught)\b", 4), (r"\b(dose|dosage|dosing)\b", 3), (r"\bhow (much|many)\b.*\b(take|give|mg|tablets?|pills?)\b", 3),
        (r"\bshould i (take|give)\b", 3), (r"\bprescribe\b", 3),
    ],
    "WARNING_SIGNS": [
        (r"\bwarning signs?\b", 4), (r"\bdanger signs?\b", 4), (r"\bred flags?\b", 4),
        (r"\bwhen (to|should)\b.*\b(see|visit|go to|seek)\b.*\b(doctor|hospital|care)\b", 3),
        (r"\bsevere (dengue|malaria|disease|illness)\b.*\bsigns?\b", 2), (r"\burgent\b|\bemergency care\b", 2),
    ],
    "SYMPTOMS": [
        (r"\bsymptoms?\b", 3), (r"\bsigns? of\b", 2), (r"\bhow do (i|you) know if\b", 2),
        (r"\bfeel like\b", 2), (r"\bclinical (features|presentation)\b", 3), (r"\bphases?\b|\bstages?\b", 1),
    ],
    "TRANSMISSION": [
        (r"\btransmi(t|ts|tted|tting|ssion)\b", 4), (r"\bspread(s|ing)?\b", 3), (r"\bcontagious\b|\binfectious\b", 3),
        (r"\b(catch|get|contract)\b.*\bfrom\b", 2), (r"\bbites?\b|\bbiting\b", 2), (r"\bvectors?\b(?! control)|\bcarr(y|ies|ier)\b", 2),
    ],
    "PREVENTION": [
        (r"\bprevent(ion|ing|ive|ed)?\b", 4), (r"\bprotect(ion|ing)?\b", 3), (r"\bavoid(ing)?\b", 2),
        (r"\breduce\b.*\b(risk|transmission|cases|spread)\b", 3), (r"\bvector control\b", 4), (r"\bcontrol(ling)?\b", 2),
        (r"\bbreeding\b", 2), (r"\b(stop|halt|limit|prevent)\b.*\b(spread\w*|breeding)\b", 4),
    ],
    "VACCINATION": [
        (r"\bvaccin(e|es|ation|ated|ate)\b", 4), (r"\bimmuni[sz](ation|ed|e)\b", 3), (r"\bdoses? of the vaccine\b", 2),
    ],
    "TREATMENT": [
        (r"\btreat(ment|ed|ing|s)?\b", 4), (r"\bcure[sd]?\b", 3), (r"\btherap(y|ies)\b", 3),
        (r"\bmanage(ment|d)?\b", 3), (r"\b(medicines?|medications?|drugs?|painkillers?)\b", 2),
        (r"\b(avoided|avoid)\b.*\b(medicines?|drugs?|painkillers?)\b", 2), (r"\bsafe (for|in|to use)\b", 1),
    ],
    "DIAGNOSIS": [
        (r"\bdiagnos(is|ed|ing|tic)\b", 4), (r"\btest(s|ed|ing)?\b", 3), (r"\blab(oratory)?\b", 3),
        (r"\b(detect|confirm)(ed|ion)?\b", 2), (r"\bscreen(ing|ed)?\b", 2),
    ],
    "EPIDEMIOLOGY": [
        (r"\bhow many\b.*\b(people|cases|deaths|countries|infections)\b", 4), (r"\b(cases|deaths|incidence|prevalence|burden)\b", 2),
        (r"\bstatistics?\b|\bdata\b|\btrends?\b", 2), (r"\bwhere\b.*\b(common|found|occur|endemic)\b", 4),
        (r"\b(global|world(wide)?|annual|each year|per year)\b", 1), (r"\btargets?\b|\bgoals?\b|\b20[23]\d\b", 2),
        (r"\bendemic\b|\boutbreaks?\b|\bepidemics?\b", 2), (r"\b(common|prevalent|found|present)\b.*\bin\b", 3),
        (r"\b(high|low|moderate)[- ]transmission\b", 3),
    ],
    "RISK_COMMUNICATION": [
        (r"\brisk communication\b", 5), (r"\bcommunicat(e|ion|ing)\b", 3), (r"\bsocial media\b", 4),
        (r"\brumou?rs?\b|\bmisinformation\b|\binfodemic\b", 4), (r"\bcommunity engagement\b|\bengag(e|ing|ement)\b", 3),
        (r"\btrust\b", 3), (r"\bpublic (information|awareness|messaging)\b", 3),
    ],
    "DISEASE_INFORMATION": [
        (r"\bwhat (is|are)\b", 1), (r"\btell me about\b|\bexplain\b|\boverview\b", 2), (r"\bcaus(e|es|ed)\b", 2),
        (r"\bhow many serotypes\b|\btypes of\b", 3), (r"\bphases?\b|\bstages?\b", 1),
    ],
}

# Entities found by NER that add evidence for an intent
ENTITY_EVIDENCE = {"TEST": ("DIAGNOSIS", 2), "VACCINE": ("VACCINATION", 2), "PREVENTION_MEASURE": ("PREVENTION", 2),
                   "VECTOR": ("TRANSMISSION", 1), "DRUG": ("TREATMENT", 1), "SYMPTOM": ("SYMPTOMS", 2),
                   "LOCATION": ("EPIDEMIOLOGY", 2)}

_COMPILED = {intent: [(re.compile(p, re.IGNORECASE), w) for p, w in cues] for intent, cues in CUES.items()}
DEFAULT_INTENT = "DISEASE_INFORMATION"


def classify_intent(text: str, entities: List[Dict[str, object]] = ()) -> Dict[str, object]:
    """Return {intent, confidence, cues, scores} for a (redacted) question."""
    scores: Dict[str, float] = {intent: 0.0 for intent in CUES}
    cues: Dict[str, List[str]] = {intent: [] for intent in CUES}
    for intent, patterns in _COMPILED.items():
        for pattern, weight in patterns:
            m = pattern.search(text)
            if m:
                scores[intent] += weight
                cues[intent].append(m.group(0))

    for label in {str(e["label"]) for e in entities}:
        if label in ENTITY_EVIDENCE:
            intent, weight = ENTITY_EVIDENCE[label]
            scores[intent] += weight
            cues[intent].append(f"{label} entity")

    total = sum(scores.values())
    if total == 0:
        return {"intent": DEFAULT_INTENT, "confidence": 0.0, "cues": [], "scores": {}}

    # Highest score wins; ties go to the intent listed first in CUES (more specific ones come first)
    best = max(CUES, key=lambda i: (scores[i], -list(CUES).index(i)))
    return {
        "intent": best,
        "confidence": round(scores[best] / total, 2),
        "cues": cues[best],
        "scores": {i: s for i, s in sorted(scores.items(), key=lambda kv: -kv[1]) if s > 0},
    }
