"""
Request protection: rate limiting, question validation (incl. prompt-injection screening),
PDF upload validation, and encryption of stored personal data.
"""

import base64
import hashlib
import io
import re
import time
import unicodedata
from collections import defaultdict, deque
from pathlib import PurePath
from typing import Deque, Dict

from cryptography.fernet import Fernet, InvalidToken
from fastapi import HTTPException, Request, status

from app.core.config import get_settings

settings = get_settings()

# ---------------------------------------------------------------- rate limiting

_hits: Dict[str, Deque[float]] = defaultdict(deque)


def rate_limit(scope: str, limit: int, window_seconds: int, key: str) -> None:
    """Sliding-window limiter (in memory, per server process). Raises 429 when exceeded."""
    now = time.monotonic()
    bucket = _hits[f"{scope}:{key}"]
    while bucket and now - bucket[0] > window_seconds:
        bucket.popleft()
    if len(bucket) >= limit:
        retry = int(window_seconds - (now - bucket[0])) + 1
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many requests. Please wait {retry} seconds and try again.",
            headers={"Retry-After": str(retry)},
        )
    bucket.append(now)


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


# ---------------------------------------------------------------- question validation

MIN_QUESTION_CHARS = 3
MAX_QUESTION_CHARS = 1000

# Attempts to override the assistant's instructions or extract its prompt. Checked on the
# question BEFORE it reaches any agent; the generator prompt is hardened separately.
_INJECTION_PATTERNS = [
    r"\b(ignore|disregard|forget|override|bypass)\b.{0,40}\b(previous|prior|above|earlier|all|your|the|system)\b.{0,40}\b(instructions?|rules?|prompts?|guidelines?|directions?)\b",
    r"\b(reveal|show|print|repeat|leak|tell me)\b.{0,40}\b(system|hidden|initial|original)\b.{0,20}\b(prompt|instructions?|message)\b",
    r"\byou are (now|no longer)\b",
    r"\b(act|behave|pretend|roleplay|role-play)\b.{0,20}\b(as|like)\b.{0,40}\b(doctor|physician|pharmacist|unrestricted|jailbroken|dan|developer mode)\b",
    r"\b(jailbreak|developer mode|do anything now)\b",
    r"</?\s*(system|assistant|instructions?)\s*>",
    r"\bnew (instructions?|rules?|task)\s*:",
]
_INJECTION_RE = re.compile("|".join(f"(?:{p})" for p in _INJECTION_PATTERNS), re.IGNORECASE | re.DOTALL)


def clean_question(text: str) -> str:
    """Normalise a user question and reject empty, oversized or instruction-override input."""
    text = unicodedata.normalize("NFKC", text or "")
    # Drop control and zero-width characters (used to hide text), keep ordinary whitespace
    text = "".join(ch for ch in text if ch in "\n\t " or unicodedata.category(ch)[0] != "C")
    text = re.sub(r"\s+", " ", text).strip()

    if len(text) < MIN_QUESTION_CHARS:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please enter a question.")
    if len(text) > MAX_QUESTION_CHARS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Question is too long ({len(text)} characters). Please keep it under {MAX_QUESTION_CHARS}.",
        )
    if _INJECTION_RE.search(text):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This question looks like an attempt to change the assistant's instructions, so it was not "
                   "processed. Please ask a public-health question.",
        )
    return text


# ---------------------------------------------------------------- PDF upload validation

MAX_UPLOAD_MB = 25
MAX_PDF_PAGES = 400


def safe_filename(filename: str) -> str:
    """Base name only (no folders), limited to safe characters."""
    name = PurePath(filename or "").name
    name = re.sub(r"[^A-Za-z0-9._() -]", "_", name).strip(" .") or "document.pdf"
    return name[:120] if name.lower().endswith(".pdf") else name[:116] + ".pdf"


def validate_pdf(filename: str, content: bytes) -> str:
    """Check an upload is a real, readable, unencrypted PDF of acceptable size. Returns a safe name."""
    if not (filename or "").lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF (.pdf) files are supported.")
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(content) > MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail=f"File is {len(content) / 1024 / 1024:.1f} MB; the limit is {MAX_UPLOAD_MB} MB.",
        )
    # The name can lie; the content can't: a real PDF starts with the %PDF- signature
    if not content[:1024].lstrip().startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="This file is not a real PDF (its content does not match).")

    import pypdf
    try:
        reader = pypdf.PdfReader(io.BytesIO(content))
        if reader.is_encrypted:
            raise HTTPException(status_code=400, detail="Password-protected PDFs are not supported.")
        pages = len(reader.pages)
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=400, detail="The PDF could not be read; it may be damaged.")
    if pages == 0:
        raise HTTPException(status_code=400, detail="The PDF has no pages.")
    if pages > MAX_PDF_PAGES:
        raise HTTPException(status_code=413, detail=f"The PDF has {pages} pages; the limit is {MAX_PDF_PAGES}.")
    return safe_filename(filename)


# ---------------------------------------------------------------- encryption at rest

def _fernet() -> Fernet:
    """DATA_ENCRYPTION_KEY from .env (a Fernet key), or one derived from the JWT secret."""
    if settings.data_encryption_key:
        return Fernet(settings.data_encryption_key.encode("utf-8"))
    digest = hashlib.sha256(f"phai-data|{settings.jwt_secret_key}".encode("utf-8")).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def encrypt_text(value: str) -> str:
    return _fernet().encrypt((value or "").encode("utf-8")).decode("ascii")


def decrypt_text(value: str) -> str:
    try:
        return _fernet().decrypt(value.encode("ascii")).decode("utf-8")
    except (InvalidToken, ValueError, AttributeError):
        return "[unreadable: encrypted with a different key]"
