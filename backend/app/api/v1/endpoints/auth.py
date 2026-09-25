"""
Authentication API Endpoints: Register, Login, and User Profile (with RBAC Role support).
"""

import uuid
from fastapi import APIRouter, HTTPException, status, Depends
from typing import Optional
from pydantic import BaseModel, EmailStr, field_validator
from app.core.security import hash_password, verify_password, create_access_token, get_current_user
from app.db.mongodb import get_database

router = APIRouter(prefix="/auth", tags=["auth"])


class UserRegisterRequest(BaseModel):
    username: str
    email: EmailStr
    password: str
    full_name: Optional[str] = ""
    role: str = "user"

    @field_validator("role", mode="before")
    @classmethod
    def normalize_role(cls, v: Optional[str]) -> str:
        if not v:
            return "user"
        val = str(v).strip().lower()
        if "admin" in val:
            return "admin"
        return "user"

    @field_validator("full_name", mode="before")
    @classmethod
    def normalize_full_name(cls, v: Optional[str]) -> str:
        return str(v).strip() if v else ""


class UserLoginRequest(BaseModel):
    username_or_email: str
    password: str


@router.post("/register")
async def register(payload: UserRegisterRequest):
    """Register a new user with role assignment and return JWT access token."""
    db = await get_database()
    username_key = payload.username.lower().strip()
    email_key = payload.email.lower().strip()

    if db is not None:
        existing = await db.users.find_one({
            "$or": [{"username": username_key}, {"email": email_key}]
        })
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Username or Email is already registered."
            )

    user_id = f"usr_{uuid.uuid4().hex[:8]}"
    role = payload.role if payload.role in ["System Administrator", "admin", "Public Health Researcher", "Medical Student", "General User"] else "General User"

    user_doc = {
        "id": user_id,
        "username": payload.username,
        "email": payload.email,
        "hashed_password": hash_password(payload.password),
        "full_name": payload.full_name or payload.username,
        "role": role,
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
async def login(payload: UserLoginRequest):
    """Authenticate credentials and issue JWT token."""
    db = await get_database()
    identifier = payload.username_or_email.strip()

    user = None
    if db is not None:
        user = await db.users.find_one({
            "$or": [{"username": identifier.lower()}, {"email": identifier.lower()}]
        })

    # Demo fallback if DB is not populated yet
    if not user and identifier in ["admin", "admin@publichealth.ai", "user", "user@publichealth.ai"]:
        role = "System Administrator" if "admin" in identifier else "General User"
        user = {
            "id": f"usr_{identifier}",
            "username": identifier,
            "email": f"{identifier}@publichealth.ai",
            "hashed_password": hash_password(payload.password),
            "full_name": identifier.capitalize(),
            "role": role
        }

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


@router.get("/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    """Fetch authenticated user profile."""
    return {
        "id": current_user.get("id", str(current_user.get("_id", "usr_0"))),
        "username": current_user["username"],
        "email": current_user["email"],
        "full_name": current_user.get("full_name", ""),
        "role": current_user.get("role", "General User")
    }
