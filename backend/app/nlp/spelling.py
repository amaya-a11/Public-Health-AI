"""
Spelling correction for questions, so a misspelled question gets the same answer as a correct one.

Found by the fairness evaluation: "can pregant women take dengue vacine" was answered "not covered"
while the correctly spelled question was answered, because misspelled words match nothing in the
keyword index or the NER lexicon. Users with lower literacy or typing on a phone should not get
worse answers.

Method: the vocabulary is built from the indexed documents themselves plus the NER lexicon, so it
contains the domain words people ask about (pregnant, vaccine, chikungunya, ...). A word is corrected
only when it is safe to do so:
  - it is at least 5 letters and does not occur anywhere in the documents or the lexicon, and
  - a vocabulary word of 6+ letters that occurs at least MIN_FREQ times is very similar to it
    (difflib similarity >= CUTOFF), e.g. "pregant" -> "pregnant", "vacine" -> "vaccine".
Common short words ("jab", "ok") and informal spellings like "youre" are left alone.
"""

import difflib
import re
from collections import Counter
from typing import Dict, List, Optional, Tuple

from app.nlp.entities import LEXICON

MIN_WORD_LEN = 5
MIN_CANDIDATE_LEN = 6
MIN_FREQ = 20
CUTOFF = 0.82

_WORD = re.compile(r"[A-Za-z]+")
_cache: Dict[str, object] = {"signature": None, "known": set(), "candidates": []}


def _lexicon_words() -> Counter:
    words: Counter = Counter()
    for forms in LEXICON.values():
        for name, surfaces in forms.items():
            for text in [name, *surfaces]:
                for w in _WORD.findall(text.lower()):
                    words[w] += MIN_FREQ  # lexicon terms always count as common
    return words


def _vocabulary(documents: List[str]) -> Tuple[set, List[str]]:
    signature = (len(documents), sum(len(d) for d in documents[:50]))
    if _cache["signature"] == signature:
        return _cache["known"], _cache["candidates"]
    freq = _lexicon_words()
    for doc in documents:
        freq.update(w.lower() for w in _WORD.findall(doc))
    known = set(freq)
    candidates = [w for w, n in freq.items() if n >= MIN_FREQ and len(w) >= MIN_CANDIDATE_LEN]
    _cache.update(signature=signature, known=known, candidates=candidates)
    return known, candidates


def correct_spelling(text: str, documents: Optional[List[str]] = None) -> Tuple[str, List[Dict[str, str]]]:
    """Return the text with safe corrections applied, and the list of corrections made."""
    if documents is None:
        from app.services.retrieval_service import _all_chunks  # the indexed passages
        documents = _all_chunks()[1]
    known, candidates = _vocabulary(documents)
    corrections: List[Dict[str, str]] = []

    def fix(match: "re.Match") -> str:
        word = match.group(0)
        lower = word.lower()
        if len(lower) < MIN_WORD_LEN or lower in known:
            return word
        best = difflib.get_close_matches(lower, candidates, n=1, cutoff=CUTOFF)
        if not best:
            return word
        fixed = best[0].capitalize() if word[0].isupper() else best[0]
        corrections.append({"from": word, "to": fixed})
        return fixed

    return _WORD.sub(fix, text), corrections
