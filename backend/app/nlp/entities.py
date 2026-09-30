"""
Medical named-entity recognition (NER) for public-health questions.

Method: dictionary (gazetteer) NER plus patterns. Each label has a lexicon of surface forms mapped
to a normalised name; the text is scanned for every form (whole words, case-insensitive, acronyms
case-sensitive), overlapping matches are resolved longest-first, and each entity is returned as a
span: the exact text, its label, the normalised name and its character offsets.

Why a lexicon rather than a statistical model: general models (e.g. spaCy's en_core_web_sm) have
no DISEASE, SYMPTOM, DRUG or VECTOR labels, and a domain gazetteer is transparent (every match can
be explained) and easy to extend. Accuracy is measured in scripts/evaluate_nlp.py.
"""

import re
from typing import Dict, List, Tuple

# label -> {normalised name: [surface forms]}. Plurals are listed explicitly.
LEXICON: Dict[str, Dict[str, List[str]]] = {
    "DISEASE": {
        "severe dengue": ["severe dengue", "dengue haemorrhagic fever", "dengue hemorrhagic fever",
                          "dengue shock syndrome", "DHF", "DSS"],
        "dengue": ["dengue", "dengue fever", "break-bone fever", "breakbone fever"],
        "malaria": ["malaria", "severe malaria", "uncomplicated malaria"],
        "chikungunya": ["chikungunya", "chikungunya fever"],
        "zika": ["zika", "zika virus disease"],
        "yellow fever": ["yellow fever"],
        "tuberculosis": ["tuberculosis", "TB"],
        "influenza": ["influenza", "flu"],
        "covid-19": ["covid-19", "covid", "coronavirus disease", "coronavirus"],
        "measles": ["measles"],
        "cholera": ["cholera"],
        "typhoid": ["typhoid", "typhoid fever"],
        "leptospirosis": ["leptospirosis", "rat fever"],
        "diabetes": ["diabetes", "type 2 diabetes", "type 1 diabetes"],
        "hiv": ["hiv", "aids", "hiv/aids"],
        "ebola": ["ebola"],
        "rabies": ["rabies"],
        "hepatitis": ["hepatitis"],
    },
    "SYMPTOM": {
        "fever": ["fever", "high fever", "fevers", "febrile"],
        "headache": ["headache", "headaches", "severe headache"],
        "pain behind the eyes": ["pain behind the eyes", "eye pain", "retro-orbital pain"],
        "joint pain": ["joint pain", "joint pains", "arthralgia"],
        "muscle pain": ["muscle pain", "muscle pains", "myalgia", "body ache", "body aches", "aches and pains"],
        "rash": ["rash", "rashes", "skin rash"],
        "nausea": ["nausea", "nauseous"],
        "vomiting": ["vomiting", "persistent vomiting", "vomit"],
        "abdominal pain": ["abdominal pain", "stomach pain", "belly pain", "abdominal tenderness"],
        "bleeding": ["bleeding", "bleeding gums", "nose bleed", "nosebleed", "mucosal bleeding", "blood in vomit", "blood in stool"],
        "fatigue": ["fatigue", "tiredness", "lethargy", "weakness"],
        "restlessness": ["restlessness", "restless"],
        "chills": ["chills", "shivering"],
        "sweating": ["sweating", "night sweats"],
        "swollen glands": ["swollen glands", "swollen lymph nodes"],
        "cough": ["cough", "coughing"],
        "shortness of breath": ["shortness of breath", "difficulty breathing", "rapid breathing"],
        "diarrhoea": ["diarrhoea", "diarrhea"],
        "loss of appetite": ["loss of appetite", "anorexia"],
        "dehydration": ["dehydration", "dehydrated"],
        "shock": ["shock"],
    },
    "DRUG": {
        "paracetamol": ["paracetamol", "acetaminophen", "panadol"],
        "ibuprofen": ["ibuprofen"],
        "aspirin": ["aspirin", "acetylsalicylic acid"],
        "nsaids": ["nsaid", "nsaids", "non-steroidal anti-inflammatory drugs", "anti-inflammatory drugs"],
        "artesunate": ["artesunate", "iv artesunate"],
        "artemether-lumefantrine": ["artemether-lumefantrine", "artemether", "coartem"],
        "chloroquine": ["chloroquine"],
        "primaquine": ["primaquine"],
        "tafenoquine": ["tafenoquine"],
        "atovaquone-proguanil": ["atovaquone-proguanil", "atovaquone", "malarone"],
        "doxycycline": ["doxycycline"],
        "mefloquine": ["mefloquine"],
        "quinine": ["quinine"],
        "antimalarials": ["antimalarial", "antimalarials", "antimalarial drugs"],
        "antibiotics": ["antibiotic", "antibiotics"],
        "oral rehydration salts": ["oral rehydration salts", "oral rehydration solution", "ORS"],
        "painkillers": ["painkiller", "painkillers", "pain relievers", "pain medication"],
    },
    "VACCINE": {
        "tak-003 (qdenga)": ["tak-003", "tak003", "qdenga"],
        "cyd-tdv (dengvaxia)": ["cyd-tdv", "dengvaxia"],
        "rts,s": ["rts,s", "rts,s/as01", "mosquirix"],
        "r21": ["r21", "r21/matrix-m"],
        "vaccine": ["vaccine", "vaccines", "dengue vaccine", "malaria vaccine", "vaccination"],
    },
    "VECTOR": {
        "aedes mosquito": ["aedes", "aedes aegypti", "aedes albopictus", "aedes mosquito", "aedes mosquitoes",
                           "aedes aegypti mosquito", "aedes aegypti mosquitoes", "aedes albopictus mosquito"],
        "anopheles mosquito": ["anopheles", "anopheles mosquito", "anopheles mosquitoes", "anopheline mosquito", "anopheline mosquitoes"],
        "mosquito": ["mosquito", "mosquitoes", "mosquitos"],
    },
    "PATHOGEN": {
        "plasmodium falciparum": ["plasmodium falciparum", "p. falciparum", "falciparum"],
        "plasmodium vivax": ["plasmodium vivax", "p. vivax", "vivax"],
        "plasmodium": ["plasmodium", "malaria parasite", "malaria parasites"],
        "dengue virus": ["dengue virus", "dengue viruses", "DENV", "DENV-1", "DENV-2", "DENV-3", "DENV-4"],
        "serotype": ["serotype", "serotypes"],
    },
    "TEST": {
        "ns1 antigen test": ["ns1", "ns1 antigen", "ns1 test"],
        "pcr": ["pcr", "rt-pcr"],
        "igm/igg antibody test": ["igm", "igg", "antibody test", "serology"],
        "blood smear microscopy": ["blood smear", "blood smears", "microscopy", "blood film"],
        "rapid diagnostic test": ["rapid diagnostic test", "rapid diagnostic tests", "RDT", "RDTs"],
        "tourniquet test": ["tourniquet test"],
        "full blood count": ["full blood count", "complete blood count", "FBC", "CBC", "platelet count", "haematocrit", "hematocrit"],
        "g6pd test": ["g6pd test", "g6pd testing", "g6pd"],
    },
    "PREVENTION_MEASURE": {
        "insecticide-treated nets": ["insecticide-treated net", "insecticide-treated nets", "bed net", "bed nets",
                                     "bednet", "bednets", "mosquito net", "mosquito nets", "ITN", "ITNs", "LLIN", "LLINs"],
        "insect repellent": ["repellent", "repellents", "insect repellent", "mosquito repellent", "deet"],
        "indoor residual spraying": ["indoor residual spraying", "IRS"],
        "larval source management": ["larval source management", "larviciding", "larvicide"],
        "removing breeding sites": ["breeding sites", "breeding site", "stagnant water", "water containers", "water storage containers"],
        "fogging": ["fogging", "space spraying"],
    },
    "POPULATION": {
        "pregnant women": ["pregnant women", "pregnant woman", "pregnant", "pregnancy", "expectant mothers"],
        "children": ["children", "child", "kids", "school children", "paediatric", "pediatric"],
        "infants": ["infants", "infant", "babies", "baby", "newborns", "newborn"],
        "older adults": ["elderly", "older adults", "older people", "senior citizens"],
        "travellers": ["travellers", "travelers", "traveller", "traveler", "tourists"],
        "health workers": ["health workers", "health care workers", "healthcare workers", "clinicians", "doctors", "nurses"],
        "community": ["community", "communities", "the public", "general public"],
    },
    "LOCATION": {
        "sri lanka": ["sri lanka", "colombo"],
        "india": ["india"],
        "south-east asia": ["south-east asia", "southeast asia", "south east asia", "asia"],
        "africa": ["africa", "sub-saharan africa", "african region"],
        "americas": ["americas", "latin america", "south america"],
        "greater mekong": ["greater mekong", "mekong"],
        "tropics": ["tropical", "subtropical", "tropics"],
    },
}

# Forms matched case-sensitively (short acronyms that would otherwise hit ordinary words)
CASE_SENSITIVE = {"DHF", "DSS", "TB", "ORS", "DENV", "DENV-1", "DENV-2", "DENV-3", "DENV-4", "RDT", "RDTs",
                  "FBC", "CBC", "ITN", "ITNs", "LLIN", "LLINs", "IRS"}

_AGE_RE = re.compile(r"\b\d{1,3}[- ]?(?:year|yr|month|week)s?[- ]old\b", re.IGNORECASE)
_YEAR_RE = re.compile(r"\b(?:19|20)\d{2}\b")


def _compile() -> List[Tuple[re.Pattern, str, str]]:
    rules = []
    for label, groups in LEXICON.items():
        for normalised, forms in groups.items():
            for form in forms:
                flags = 0 if form in CASE_SENSITIVE else re.IGNORECASE
                # Word boundaries that also work for forms starting/ending with punctuation (e.g. "rts,s")
                rules.append((re.compile(rf"(?<![\w-]){re.escape(form)}(?![\w-])", flags), label, normalised))
    return rules


_RULES = _compile()


def extract_entities(text: str) -> List[Dict[str, object]]:
    """Return entity spans in reading order: {text, label, normalized, start, end}."""
    candidates = []
    for pattern, label, normalised in _RULES:
        for m in pattern.finditer(text):
            candidates.append((m.start(), m.end(), label, normalised))
    for m in _AGE_RE.finditer(text):
        candidates.append((m.start(), m.end(), "AGE", m.group(0).lower()))
    for m in _YEAR_RE.finditer(text):
        candidates.append((m.start(), m.end(), "DATE", m.group(0)))

    # Longest match wins; then earliest. A span overlapping an accepted one is dropped.
    candidates.sort(key=lambda c: (-(c[1] - c[0]), c[0]))
    accepted: List[Tuple[int, int, str, str]] = []
    for start, end, label, normalised in candidates:
        if all(end <= s or start >= e for s, e, _, _ in accepted):
            accepted.append((start, end, label, normalised))
    accepted.sort(key=lambda c: c[0])
    return [
        {"text": text[s:e], "label": label, "normalized": normalised, "start": s, "end": e}
        for s, e, label, normalised in accepted
    ]


def group_entities(entities: List[Dict[str, object]]) -> Dict[str, List[str]]:
    """{label: [distinct normalised names]} for display and downstream agents."""
    grouped: Dict[str, List[str]] = {}
    for ent in entities:
        names = grouped.setdefault(str(ent["label"]), [])
        if ent["normalized"] not in names:
            names.append(str(ent["normalized"]))
    return grouped
