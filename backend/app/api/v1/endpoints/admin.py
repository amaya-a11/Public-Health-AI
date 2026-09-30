"""
Admin Panel: user management, a system overview and recent activity, all from real data.

- Users: every account with its role, sign-up date and how many questions it asked. Admins can
  change a user's role or delete an account (with its history). Safeguards: an admin cannot demote
  or delete themself, and the last administrator can never be removed.
- Activity: the latest questions from the question log (chat_history) as who / when / outcome /
  intent / response time. The question text is encrypted and is not shown here.
"""

from collections import Counter
from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel

from app.core.security import ADMIN_ROLES, is_admin, require_admin
from app.db.chromadb import get_chroma_collection
from app.db.mongodb import get_database

router = APIRouter(prefix="/admin", tags=["admin"])

ROLE_VALUES = {"admin": "admin", "user": "General User"}


async def _db():
    db = await get_database()
    if db is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database unavailable.")
    return db


def _role_key(role: str) -> str:
    return "admin" if str(role).lower() in {r.lower() for r in ADMIN_ROLES} else "user"


async def _admin_count(db) -> int:
    return await db.users.count_documents({"role": {"$in": ADMIN_ROLES}})


@router.get("/overview")
async def overview(current_user: dict = Depends(require_admin)) -> Dict[str, Any]:
    db = await _db()
    users = await db.users.find({}, {"_id": 0, "role": 1}).to_list(length=10_000)
    history = await db.chat_history.find({}, {"_id": 0, "status": 1, "outcome": 1, "pii_redacted": 1}).to_list(length=50_000)
    try:
        col = get_chroma_collection("public_health_rag")
        metas = col.get(limit=col.count() or 1).get("metadatas") or []
        kb = {"chunks": len(metas), "documents": len({(m or {}).get("doc_id") for m in metas} - {None})}
    except Exception:
        kb = {"chunks": None, "documents": None}
    return {
        "users": len(users),
        "admins": sum(1 for u in users if _role_key(u.get("role", "")) == "admin"),
        "questions": len(history),
        "blocked": sum(1 for h in history if h.get("status") == "blocked" or h.get("outcome") == "blocked"),
        "pii_redacted": sum(1 for h in history if h.get("pii_redacted")),
        "knowledge_base": kb,
    }


@router.get("/users")
async def list_users(current_user: dict = Depends(require_admin)) -> Dict[str, Any]:
    db = await _db()
    users = await db.users.find({}, {"_id": 0, "hashed_password": 0}).to_list(length=10_000)
    counts: Counter = Counter()
    last_seen: Dict[str, str] = {}
    async for h in db.chat_history.find({}, {"_id": 0, "username": 1, "timestamp": 1}):
        name = h.get("username")
        counts[name] += 1
        ts = h.get("timestamp") or ""
        if ts > last_seen.get(name, ""):
            last_seen[name] = ts
    rows = [{
        "username": u["username"],
        "full_name": u.get("full_name") or "",
        "email": u.get("email", ""),
        "role": _role_key(u.get("role", "")),
        "created_at": u.get("created_at"),
        "questions": counts.get(u["username"], 0),
        "last_active": last_seen.get(u["username"]),
        "is_you": u["username"] == current_user["username"],
    } for u in users]
    # Admins first, then the most recently active (sorts are stable: the last key applied wins first)
    rows.sort(key=lambda r: r["last_active"] or "", reverse=True)
    rows.sort(key=lambda r: r["role"] != "admin")
    return {"users": rows}


class RoleChange(BaseModel):
    role: str


@router.patch("/users/{username}")
async def change_role(username: str, payload: RoleChange, current_user: dict = Depends(require_admin)) -> Dict[str, Any]:
    if payload.role not in ROLE_VALUES:
        raise HTTPException(status_code=400, detail="Role must be 'admin' or 'user'.")
    db = await _db()
    target = await db.users.find_one({"username": username}, {"role": 1})
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")
    if username == current_user["username"]:
        raise HTTPException(status_code=400, detail="You cannot change your own role.")
    if payload.role == "user" and is_admin(target) and await _admin_count(db) <= 1:
        raise HTTPException(status_code=400, detail="The last administrator cannot be demoted.")
    await db.users.update_one({"username": username}, {"$set": {"role": ROLE_VALUES[payload.role]}})
    return {"username": username, "role": payload.role}


@router.delete("/users/{username}")
async def delete_user(username: str, current_user: dict = Depends(require_admin)) -> Dict[str, Any]:
    db = await _db()
    target = await db.users.find_one({"username": username}, {"role": 1})
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")
    if username == current_user["username"]:
        raise HTTPException(status_code=400, detail="You cannot delete your own account here.")
    if is_admin(target) and await _admin_count(db) <= 1:
        raise HTTPException(status_code=400, detail="The last administrator cannot be deleted.")
    history = await db.chat_history.delete_many({"username": username})
    await db.users.delete_one({"username": username})
    return {"status": "deleted", "username": username, "history_deleted": history.deleted_count}


@router.get("/activity")
async def recent_activity(limit: int = Query(default=30, ge=1, le=200),
                          current_user: dict = Depends(require_admin)) -> Dict[str, Any]:
    db = await _db()
    fields = {"_id": 0, "username": 1, "timestamp": 1, "status": 1, "outcome": 1, "intent": 1,
              "latency_ms": 1, "pii_redacted": 1, "citations": 1, "disease": 1}
    docs = await db.chat_history.find({}, fields).sort("timestamp", -1).to_list(length=limit)
    events = []
    for d in docs:
        outcome = d.get("outcome") or ("blocked" if d.get("status") == "blocked" else
                                       "answered" if d.get("citations") else "not_covered")
        events.append({
            "timestamp": d.get("timestamp"), "username": d.get("username"), "outcome": outcome,
            "intent": d.get("intent"), "disease": None if d.get("disease") == "Public Health" else d.get("disease"),
            "citations": len(d.get("citations") or []), "latency_ms": d.get("latency_ms"),
            "pii_redacted": bool(d.get("pii_redacted")),
        })
    return {"events": events}
