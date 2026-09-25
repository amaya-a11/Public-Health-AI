"""
Security, authentication, password hashing, JWT generation, and Role-Based Access Control (RBAC).
"""

from datetime import datetime, timedelta, timezone
from typing import Optional, List
import jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from pydantic import BaseModel

from app.core.config import get_settings
from app.db.mongodb import get_database

import bcrypt

settings = get_settings()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)


class TokenData(BaseModel):
    username: str
    role: str
    exp: Optional[datetime] = None


def hash_password(password: str) -> str:
    pwd_bytes = password.encode("utf-8")[:72]
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(pwd_bytes, salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        pwd_bytes = plain_password.encode("utf-8")[:72]
        return bcrypt.checkpw(pwd_bytes, hashed_password.encode("utf-8"))
    except Exception:
        # Fallback in case old passlib hash format
        try:
            pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
            return pwd_context.verify(plain_password, hashed_password)
        except Exception:
            return False


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.access_token_expire_minutes)
    )
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


async def get_current_user(token: Optional[str] = Depends(oauth2_scheme)) -> dict:
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token missing",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
        username: str = payload.get("sub") or payload.get("username")
        if username is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token claims")
    except jwt.PyJWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Could not validate credentials")

    db = await get_database()
    user = None
    if db is not None:
        user = await db.users.find_one({"username": username})
        if not user:
            user = await db.users.find_one({"email": username})

    if not user:
        # Provide fallback in memory user if DB is not connected yet during test
        user = {
            "id": "usr_demo",
            "username": username,
            "email": f"{username}@publichealth.ai",
            "role": payload.get("role", "General User")
        }
    else:
        user["_id"] = str(user["_id"])

    return user


def require_roles(allowed_roles: List[str]):
    async def role_checker(current_user: dict = Depends(get_current_user)):
        user_role = current_user.get("role", "General User")
        # Normalize role checks for admin
        normalized_allowed = [r.lower() for r in allowed_roles]
        if user_role.lower() not in normalized_allowed and "admin" not in normalized_allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{user_role}' lacks required permissions. Required: {allowed_roles}",
            )
        return current_user
    return role_checker


require_admin = require_roles(["System Administrator", "admin"])
require_user = require_roles(["System Administrator", "admin", "Public Health Researcher", "Medical Student", "General User", "user"])


async def get_optional_user(token: Optional[str] = Depends(oauth2_scheme)) -> dict:
    """Returns authenticated user if valid token present, or anonymous user dictionary."""
    if not token:
        return {"username": "anonymous", "role": "user", "id": "usr_anon"}
    try:
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
        username: str = payload.get("sub") or payload.get("username")
        if not username:
            return {"username": "anonymous", "role": "user", "id": "usr_anon"}
    except jwt.PyJWTError:
        return {"username": "anonymous", "role": "user", "id": "usr_anon"}

    try:
        db = await get_database()
        user = None
        if db is not None:
            user = await db.users.find_one({"username": username})
            if not user:
                user = await db.users.find_one({"email": username})

        if not user:
            user = {
                "id": "usr_demo",
                "username": username,
                "email": f"{username}@publichealth.ai",
                "role": payload.get("role", "General User")
            }
        else:
            user["_id"] = str(user["_id"])
        return user
    except Exception:
        return {"username": username, "role": "user", "id": "usr_demo"}

