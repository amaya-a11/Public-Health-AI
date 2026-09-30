"""
Authentication API Endpoints: Register, Login, and User Profile (with RBAC Role support).
"""

import re
import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, status, Depends, Request
from typing import Optional
from pydantic import BaseModel, EmailStr, field_validator
from app.core.security import hash_password, verify_password, create_access_token, get_current_user, is_admin
from app.db.mongodb import get_database
from app.core.protection import rate_limit, client_ip

router = APIRouter(prefix="/auth", tags=["auth"])


def _password_rule(v: str) -> str:
    """One password policy for sign-up and password changes (the frontend checklist shows the same rules)."""
    if not 8 <= len(v) <= 128 or not re.search(r"[A-Za-z]", v) or not re.search(r"\d", v):
        raise ValueError("Password must be 8-128 characters and include at least one letter and one number.")
    return v


class UserRegisterRequest(BaseModel):
    username: str
    email: EmailStr
    password: str
    full_name: Optional[str] = ""
    # No role field: self-registration always creates a normal user. Admins are promoted with
    # scripts/set_user_role.py, so nobody can sign up as an admin.

    @field_validator("username")
    @classmethod
    def check_username(cls, v: str) -> str:
        v = v.strip()
        if not re.fullmatch(r"[A-Za-z0-9_.-]{3,30}", v):
            raise ValueError("Username must be 3-30 characters: letters, numbers, dot, dash or underscore.")
        return v

    @field_validator("password")
    @classmethod
    def check_password(cls, v: str) -> str:
        return _password_rule(v)

    @field_validator("full_name", mode="before")
    @classmethod
    def normalize_full_name(cls, v: Optional[str]) -> str:
        return str(v).strip()[:80] if v else ""


class UserLoginRequest(BaseModel):
    username_or_email: str
    password: str


def _same_text(value: str) -> dict:
    """Case-insensitive exact match, so "Amaya" and "amaya" are the same account."""
    return {"$regex": f"^{re.escape(value.strip())}$", "$options": "i"}


@router.post("/register")
async def register(payload: UserRegisterRequest, request: Request):
    """Register a new (non-admin) user and return JWT access token."""
    rate_limit("register", limit=5, window_seconds=3600, key=client_ip(request))
    db = await get_database()
    email_key = payload.email.lower().strip()

    if db is not None:
        existing = await db.users.find_one({
            "$or": [{"username": _same_text(payload.username)}, {"email": _same_text(email_key)}]
        })
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Username or Email is already registered."
            )

    user_id = f"usr_{uuid.uuid4().hex[:8]}"
    role = "General User"

    user_doc = {
        "id": user_id,
        "username": payload.username,
        "email": email_key,
        "hashed_password": hash_password(payload.password),
        "full_name": payload.full_name or payload.username,
        "role": role,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }

    if db is not None:
        await db.users.insert_one(user_doc)

    access_token = create_access_token(data={"sub": payload.username, "role": role})

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user_id,
            "username": payload.username,
            "email": payload.email,
            "full_name": user_doc["full_name"],
            "role": role
        }
    }


@router.post("/login")
async def login(payload: UserLoginRequest, request: Request):
    """Authenticate credentials and issue JWT token."""
    # Brute-force protection: attempts per IP address and per account
    rate_limit("login-ip", limit=10, window_seconds=300, key=client_ip(request))
    identifier = payload.username_or_email.strip()
    rate_limit("login-account", limit=5, window_seconds=300, key=identifier.lower())
    db = await get_database()

    user = None
    if db is not None:
        user = await db.users.find_one({
            "$or": [{"username": _same_text(identifier)}, {"email": _same_text(identifier)}]
        })

    if not user or not verify_password(payload.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username/email or password"
        )

    user_role = user.get("role", "General User")
    token = create_access_token(data={"sub": user["username"], "role": user_role})

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user.get("id", str(user.get("_id", "usr_0"))),
            "username": user["username"],
            "email": user["email"],
            "full_name": user.get("full_name", user["username"]),
            "role": user_role
        }
    }


def _profile(user: dict) -> dict:
    return {
        "id": user.get("id", str(user.get("_id", "usr_0"))),
        "username": user["username"],
        "email": user["email"],
        "full_name": user.get("full_name", ""),
        "role": user.get("role", "General User"),
        "created_at": user.get("created_at"),
        "password_changed_at": user.get("password_changed_at"),
    }


@router.get("/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    """Fetch authenticated user profile."""
    return _profile(current_user)


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    email: Optional[EmailStr] = None

    @field_validator("full_name", mode="before")
    @classmethod
    def normalize_full_name(cls, v: Optional[str]) -> Optional[str]:
        return None if v is None else str(v).strip()[:80]


class PasswordChangeRequest(BaseModel):
    current_password: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def check_password(cls, v: str) -> str:
        return _password_rule(v)


class AccountDeleteRequest(BaseModel):
    password: str


async def _users_db():
    db = await get_database()
    if db is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="User database unavailable.")
    return db


@router.patch("/me")
async def update_me(payload: ProfileUpdateRequest, current_user: dict = Depends(get_current_user)):
    """Update your own name and email. Username and role cannot be changed here."""
    db = await _users_db()
    changes = {}
    if payload.full_name is not None:
        changes["full_name"] = payload.full_name or current_user["username"]
    if payload.email is not None:
        email = payload.email.lower().strip()
        if email != current_user["email"].lower():
            taken = await db.users.find_one({"email": _same_text(email), "username": {"$ne": current_user["username"]}})
            if taken:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="That email is already used by another account.")
            changes["email"] = email
    if changes:
        await db.users.update_one({"username": current_user["username"]}, {"$set": changes})
    return _profile({**current_user, **changes})


@router.post("/change-password")
async def change_password(payload: PasswordChangeRequest, current_user: dict = Depends(get_current_user)):
    """Change your own password. The current password is required, so a stolen session alone cannot do it."""
    rate_limit("change-password", limit=5, window_seconds=900, key=current_user["username"])
    db = await _users_db()
    stored = await db.users.find_one({"username": current_user["username"]}, {"hashed_password": 1})
    if not stored or not verify_password(payload.current_password, stored["hashed_password"]):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Your current password is not correct.")
    if payload.current_password == payload.new_password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="The new password must be different from the current one.")
    changed_at = datetime.now(timezone.utc).isoformat()
    await db.users.update_one({"username": current_user["username"]},
                              {"$set": {"hashed_password": hash_password(payload.new_password), "password_changed_at": changed_at}})
    return {"status": "success", "password_changed_at": changed_at}


@router.post("/delete-account")
async def delete_account(payload: AccountDeleteRequest, current_user: dict = Depends(get_current_user)):
    """Delete your own account and all of your question history (right to erasure). Needs your password.
    Admin accounts cannot delete themselves here, so the system is never left without an administrator."""
    if is_admin(current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Administrator accounts cannot be deleted from the profile page.")
    rate_limit("delete-account", limit=5, window_seconds=900, key=current_user["username"])
    db = await _users_db()
    stored = await db.users.find_one({"username": current_user["username"]}, {"hashed_password": 1})
    if not stored or not verify_password(payload.password, stored["hashed_password"]):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Password is not correct.")
    history = await db.chat_history.delete_many({"username": current_user["username"]})
    await db.users.delete_one({"username": current_user["username"]})
    return {"status": "deleted", "history_deleted": history.deleted_count}
